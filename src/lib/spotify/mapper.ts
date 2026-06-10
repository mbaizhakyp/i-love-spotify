import type { AnalyzedTrack } from "@/lib/analysis/types";
import type {
  SpotifyArtist,
  SpotifyAudioFeatures,
  SpotifyPlaylistItem,
} from "./types";

/**
 * Converts raw Spotify playlist items + artist details + audio features into
 * the engine's AnalyzedTrack shape. Deleted/unavailable items (null track)
 * are skipped; local tracks are kept but flagged.
 */
export function toAnalyzedTracks(
  items: SpotifyPlaylistItem[],
  artistsById: Map<string, SpotifyArtist>,
  featuresById: Map<string, SpotifyAudioFeatures>
): AnalyzedTrack[] {
  const out: AnalyzedTrack[] = [];
  for (const item of items) {
    const t = item.track;
    if (!t || !t.name) continue; // deleted or unavailable track

    const isLocal = Boolean(item.is_local || t.is_local || !t.id);
    const genres = [
      ...new Set(
        t.artists.flatMap((a) => (a.id ? (artistsById.get(a.id)?.genres ?? []) : []))
      ),
    ];
    const f = t.id ? featuresById.get(t.id) : undefined;

    out.push({
      spotifyId: isLocal ? null : t.id,
      name: t.name,
      artists: t.artists.map((a) => ({ id: a.id, name: a.name })),
      albumName: t.album?.name ?? null,
      albumImage: t.album?.images?.[0]?.url ?? null,
      durationMs: t.duration_ms ?? 0,
      popularity: typeof t.popularity === "number" ? t.popularity : null,
      explicit: Boolean(t.explicit),
      releaseDate: t.album?.release_date ?? null,
      spotifyUrl: t.external_urls?.spotify ?? null,
      isLocal,
      genres,
      features: f
        ? {
            danceability: f.danceability,
            energy: f.energy,
            valence: f.valence,
            tempo: f.tempo,
            acousticness: f.acousticness,
            instrumentalness: f.instrumentalness,
            speechiness: f.speechiness,
            liveness: f.liveness,
          }
        : null,
    });
  }
  return out;
}
