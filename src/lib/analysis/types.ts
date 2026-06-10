// Input/output types for the PlaylistIQ analysis engine.
// The engine is pure and deterministic: same input -> same output.

export interface AudioFeatureSet {
  danceability: number;
  energy: number;
  valence: number;
  tempo: number;
  acousticness: number;
  instrumentalness: number;
  speechiness: number;
  liveness: number;
}

export interface AnalyzedTrack {
  /** null for local files / unavailable tracks */
  spotifyId: string | null;
  name: string;
  artists: { id: string | null; name: string }[];
  albumName: string | null;
  albumImage: string | null;
  durationMs: number;
  popularity: number | null;
  explicit: boolean;
  /** "YYYY", "YYYY-MM" or "YYYY-MM-DD" */
  releaseDate: string | null;
  spotifyUrl: string | null;
  isLocal: boolean;
  /** genres of this track's artists (deduped) */
  genres: string[];
  features: AudioFeatureSet | null;
}

export type DuplicateType = "exact-id" | "title-artist";

export interface DuplicateGroup {
  type: DuplicateType;
  /** normalized key the group matched on */
  key: string;
  name: string;
  artist: string;
  /** positions (0-based) of all occurrences in the playlist */
  indices: number[];
}

export interface CountEntry {
  name: string;
  count: number;
}

export interface YearBucket {
  year: number;
  count: number;
}

export interface DecadeBucket {
  decade: number; // e.g. 1990
  count: number;
}

export interface PopularityBucket {
  /** inclusive lower bound, e.g. 0, 10, ..., 90 */
  from: number;
  count: number;
}

export interface OutlierTrack {
  index: number;
  name: string;
  artist: string;
  /** mean absolute z-score across compared features */
  score: number;
  /** human-readable reasons, e.g. "much higher energy" */
  reasons: string[];
}

export type OrganizeMode =
  | "remove-duplicates"
  | "sort-energy-asc"
  | "sort-energy-desc"
  | "sort-tempo-asc"
  | "sort-tempo-desc"
  | "remove-outliers";

export type SuggestionSeverity = "high" | "medium" | "low";

export interface Suggestion {
  id: string;
  title: string;
  explanation: string;
  severity: SuggestionSeverity;
  /** 0-based playlist positions affected, if applicable */
  affectedTrackIndices?: number[];
  /** organize mode this suggestion can apply directly */
  action?: OrganizeMode;
}

export type MoodLabel = "Euphoric" | "Chill" | "Melancholy" | "Intense" | "Balanced";

export interface AudioProfile {
  available: boolean;
  /** fraction of tracks that had audio features (0..1) */
  coverage: number;
  avgDanceability: number | null;
  avgEnergy: number | null;
  avgValence: number | null;
  avgTempo: number | null;
  avgAcousticness: number | null;
  avgInstrumentalness: number | null;
  avgSpeechiness: number | null;
  avgLiveness: number | null;
}

export interface MoodQuadrants {
  euphoric: number;
  chill: number;
  melancholy: number;
  intense: number;
}

export interface PlaylistAnalysis {
  totalTracks: number;
  uniqueTrackCount: number;
  duplicateCount: number;
  duplicateGroups: DuplicateGroup[];
  uniqueArtistCount: number;
  topArtists: CountEntry[];
  topGenres: CountEntry[];
  avgPopularity: number | null;
  explicitCount: number;
  explicitPct: number;
  avgDurationMs: number;
  yearDistribution: YearBucket[];
  decadeDistribution: DecadeBucket[];
  popularityDistribution: PopularityBucket[];
  audioProfile: AudioProfile;
  moodLabel: MoodLabel | null;
  moodQuadrants: MoodQuadrants | null;
  /** 0..100 — higher = more varied artists/genres */
  diversityScore: number | null;
  /** 0..100 — higher = more sonically consistent */
  cohesionScore: number | null;
  overrepresentedArtists: CountEntry[];
  outliers: OutlierTrack[];
  suggestions: Suggestion[];
}
