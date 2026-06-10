import { getSpotifyAccessToken } from "./token";
import type {
  SpotifyArtist,
  SpotifyAudioFeatures,
  SpotifyPaging,
  SpotifyPlaylistItem,
  SpotifyPlaylistSummary,
  SpotifyUserProfile,
} from "./types";

const API_BASE = "https://api.spotify.com/v1";
const MAX_RETRIES = 3;

export class SpotifyApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
    this.name = "SpotifyApiError";
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Authenticated Spotify Web API client bound to one user.
 * Handles 429 rate limiting (Retry-After) and transient 5xx with retries.
 */
export class SpotifyClient {
  constructor(private userId: string) {}

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    let lastError: Error = new SpotifyApiError("Spotify request failed", 500);
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      const token = await getSpotifyAccessToken(this.userId);
      const url = path.startsWith("http") ? path : `${API_BASE}${path}`;
      const res = await fetch(url, {
        ...init,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          ...init?.headers,
        },
        cache: "no-store",
      });

      if (res.status === 429) {
        const retryAfter = Number(res.headers.get("Retry-After") ?? "1");
        await sleep(Math.min(retryAfter, 30) * 1000);
        lastError = new SpotifyApiError("Spotify rate limit exceeded", 429);
        continue;
      }
      if (res.status >= 500) {
        await sleep(500 * (attempt + 1));
        lastError = new SpotifyApiError(`Spotify server error (${res.status})`, res.status);
        continue;
      }
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new SpotifyApiError(
          `Spotify API ${res.status} on ${path}: ${body.slice(0, 300)}`,
          res.status
        );
      }
      if (res.status === 204) return undefined as T;
      return (await res.json()) as T;
    }
    throw lastError;
  }

  async getProfile(): Promise<SpotifyUserProfile> {
    return this.request<SpotifyUserProfile>("/me");
  }

  /** All playlists of the current user, following pagination. */
  async getAllPlaylists(): Promise<SpotifyPlaylistSummary[]> {
    const out: SpotifyPlaylistSummary[] = [];
    let url: string | null = "/me/playlists?limit=50";
    while (url) {
      const page: SpotifyPaging<SpotifyPlaylistSummary> =
        await this.request<SpotifyPaging<SpotifyPlaylistSummary>>(url);
      out.push(...page.items.filter(Boolean));
      url = page.next;
    }
    return out;
  }

  async getPlaylist(playlistId: string): Promise<SpotifyPlaylistSummary> {
    return this.request<SpotifyPlaylistSummary>(
      `/playlists/${playlistId}?fields=id,name,description,images,owner(id,display_name),public,collaborative,snapshot_id,tracks(total),external_urls`
    );
  }

  /** All items of a playlist, following pagination (100 per page). */
  async getAllPlaylistItems(playlistId: string): Promise<SpotifyPlaylistItem[]> {
    const fields =
      "items(added_at,is_local,track(id,name,duration_ms,explicit,popularity,is_local,external_urls,album(name,release_date,images),artists(id,name))),next,total";
    const out: SpotifyPlaylistItem[] = [];
    let url: string | null =
      `/playlists/${playlistId}/tracks?limit=100&fields=${encodeURIComponent(fields)}`;
    while (url) {
      const page: SpotifyPaging<SpotifyPlaylistItem> =
        await this.request<SpotifyPaging<SpotifyPlaylistItem>>(url);
      out.push(...page.items);
      url = page.next;
    }
    return out;
  }

  /** Artist details in batches of 50. Unknown IDs are skipped. */
  async getArtists(artistIds: string[]): Promise<SpotifyArtist[]> {
    const unique = [...new Set(artistIds)].filter(Boolean);
    const out: SpotifyArtist[] = [];
    for (let i = 0; i < unique.length; i += 50) {
      const batch = unique.slice(i, i + 50);
      const res = await this.request<{ artists: (SpotifyArtist | null)[] }>(
        `/artists?ids=${batch.join(",")}`
      );
      out.push(...res.artists.filter((a): a is SpotifyArtist => a !== null));
    }
    return out;
  }

  /**
   * Audio features in batches of 100. Returns a map keyed by track ID.
   *
   * Note: Spotify deprecated this endpoint for apps created after Nov 2024
   * (returns 403). We degrade gracefully: analysis still works, audio-feature
   * sections are simply marked unavailable.
   */
  async getAudioFeatures(trackIds: string[]): Promise<Map<string, SpotifyAudioFeatures>> {
    const unique = [...new Set(trackIds)].filter(Boolean);
    const map = new Map<string, SpotifyAudioFeatures>();
    for (let i = 0; i < unique.length; i += 100) {
      const batch = unique.slice(i, i + 100);
      try {
        const res = await this.request<{ audio_features: (SpotifyAudioFeatures | null)[] }>(
          `/audio-features?ids=${batch.join(",")}`
        );
        for (const f of res.audio_features) {
          if (f) map.set(f.id, f);
        }
      } catch (err) {
        if (err instanceof SpotifyApiError && (err.status === 403 || err.status === 401)) {
          // Endpoint unavailable for this app — stop trying further batches.
          return map;
        }
        throw err;
      }
    }
    return map;
  }

  async createPlaylist(
    spotifyUserId: string,
    name: string,
    description: string
  ): Promise<{ id: string; external_urls: { spotify?: string } }> {
    return this.request(`/users/${encodeURIComponent(spotifyUserId)}/playlists`, {
      method: "POST",
      body: JSON.stringify({ name, description, public: false }),
    });
  }

  /** Add tracks in batches of 100 (Spotify's per-request maximum). */
  async addTracksToPlaylist(playlistId: string, trackUris: string[]): Promise<void> {
    for (let i = 0; i < trackUris.length; i += 100) {
      const batch = trackUris.slice(i, i + 100);
      await this.request(`/playlists/${playlistId}/tracks`, {
        method: "POST",
        body: JSON.stringify({ uris: batch }),
      });
    }
  }
}
