// Minimal Spotify Web API response types used by PlaylistIQ.

export interface SpotifyImage {
  url: string;
  width: number | null;
  height: number | null;
}

export interface SpotifyPlaylistSummary {
  id: string;
  name: string;
  description: string | null;
  images: SpotifyImage[] | null;
  owner: { id: string; display_name: string | null };
  public: boolean | null;
  collaborative: boolean;
  snapshot_id: string;
  tracks: { total: number };
  external_urls: { spotify?: string };
}

export interface SpotifyArtistRef {
  id: string | null;
  name: string;
}

export interface SpotifyTrack {
  id: string | null;
  name: string;
  duration_ms: number;
  explicit: boolean;
  popularity?: number;
  is_local?: boolean;
  external_urls?: { spotify?: string };
  album?: {
    name: string;
    release_date: string | null;
    images: SpotifyImage[] | null;
  };
  artists: SpotifyArtistRef[];
}

export interface SpotifyPlaylistItem {
  added_at: string | null;
  is_local: boolean;
  track: SpotifyTrack | null;
}

export interface SpotifyArtist {
  id: string;
  name: string;
  genres: string[];
}

export interface SpotifyAudioFeatures {
  id: string;
  danceability: number;
  energy: number;
  valence: number;
  tempo: number;
  acousticness: number;
  instrumentalness: number;
  speechiness: number;
  liveness: number;
}

export interface SpotifyPaging<T> {
  items: T[];
  next: string | null;
  total: number;
}

export interface SpotifyUserProfile {
  id: string;
  display_name: string | null;
}
