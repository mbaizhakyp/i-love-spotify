import type {
  AnalyzedTrack,
  AudioFeatureSet,
  AudioProfile,
  CountEntry,
  DecadeBucket,
  PopularityBucket,
  YearBucket,
} from "./types";

export function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

/** Top artists by track appearances (every credited artist counts once per track). */
export function topArtists(tracks: AnalyzedTrack[], limit = 8): CountEntry[] {
  const counts = new Map<string, number>();
  for (const t of tracks) {
    for (const a of t.artists) {
      if (!a.name) continue;
      counts.set(a.name, (counts.get(a.name) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function uniqueArtistCount(tracks: AnalyzedTrack[]): number {
  const names = new Set<string>();
  for (const t of tracks) for (const a of t.artists) if (a.name) names.add(a.name);
  return names.size;
}

/** Top genres by track appearances (each genre counts once per track). */
export function topGenres(tracks: AnalyzedTrack[], limit = 8): CountEntry[] {
  const counts = new Map<string, number>();
  for (const t of tracks) {
    for (const g of new Set(t.genres)) {
      counts.set(g, (counts.get(g) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit);
}

export function releaseYear(track: AnalyzedTrack): number | null {
  if (!track.releaseDate) return null;
  const y = parseInt(track.releaseDate.slice(0, 4), 10);
  return Number.isFinite(y) && y > 1000 ? y : null;
}

export function yearDistribution(tracks: AnalyzedTrack[]): YearBucket[] {
  const counts = new Map<number, number>();
  for (const t of tracks) {
    const y = releaseYear(t);
    if (y !== null) counts.set(y, (counts.get(y) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => a.year - b.year);
}

export function decadeDistribution(tracks: AnalyzedTrack[]): DecadeBucket[] {
  const counts = new Map<number, number>();
  for (const t of tracks) {
    const y = releaseYear(t);
    if (y !== null) {
      const d = Math.floor(y / 10) * 10;
      counts.set(d, (counts.get(d) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([decade, count]) => ({ decade, count }))
    .sort((a, b) => a.decade - b.decade);
}

/** Popularity histogram in 10-point buckets (0-9, 10-19, ..., 90-100). */
export function popularityDistribution(tracks: AnalyzedTrack[]): PopularityBucket[] {
  const buckets = Array.from({ length: 10 }, (_, i) => ({ from: i * 10, count: 0 }));
  for (const t of tracks) {
    if (t.popularity === null || t.popularity === undefined) continue;
    const idx = Math.min(9, Math.floor(t.popularity / 10));
    buckets[idx].count++;
  }
  return buckets;
}

export const FEATURE_KEYS = [
  "danceability",
  "energy",
  "valence",
  "tempo",
  "acousticness",
  "instrumentalness",
  "speechiness",
  "liveness",
] as const satisfies readonly (keyof AudioFeatureSet)[];

export function featureAverage(
  tracks: AnalyzedTrack[],
  key: keyof AudioFeatureSet
): number | null {
  const values = tracks
    .map((t) => t.features?.[key])
    .filter((v): v is number => typeof v === "number");
  return mean(values);
}

export function audioProfile(tracks: AnalyzedTrack[]): AudioProfile {
  const withFeatures = tracks.filter((t) => t.features !== null).length;
  const coverage = tracks.length === 0 ? 0 : withFeatures / tracks.length;
  const avg = (k: keyof AudioFeatureSet) => {
    const v = featureAverage(tracks, k);
    return v === null ? null : round2(v);
  };
  return {
    available: withFeatures > 0,
    coverage: round2(coverage),
    avgDanceability: avg("danceability"),
    avgEnergy: avg("energy"),
    avgValence: avg("valence"),
    avgTempo: avg("tempo"),
    avgAcousticness: avg("acousticness"),
    avgInstrumentalness: avg("instrumentalness"),
    avgSpeechiness: avg("speechiness"),
    avgLiveness: avg("liveness"),
  };
}
