import type {
  AnalyzedTrack,
  AudioFeatureSet,
  CountEntry,
  MoodLabel,
  MoodQuadrants,
  OutlierTrack,
} from "./types";
import { mean } from "./stats";

/**
 * Features used for cohesion and outlier detection. Tempo is rescaled to 0..1
 * (dividing by TEMPO_SCALE) so it is comparable with the 0..1 features.
 */
export const DISTANCE_KEYS = [
  "energy",
  "valence",
  "tempo",
  "danceability",
  "acousticness",
  "instrumentalness",
] as const satisfies readonly (keyof AudioFeatureSet)[];

export const TEMPO_SCALE = 250;

function scaled(features: AudioFeatureSet, key: (typeof DISTANCE_KEYS)[number]): number {
  const v = features[key];
  return key === "tempo" ? Math.min(1, v / TEMPO_SCALE) : v;
}

/**
 * Cohesion score (0..100), documented formula:
 * 1. Build the playlist's average feature vector over DISTANCE_KEYS
 *    (tempo scaled to 0..1).
 * 2. For each track, take the mean absolute deviation from that average.
 * 3. Cohesion = 100 * (1 - avgDeviation / 0.35), clamped to 0..100.
 *
 * 0.35 is the deviation at which a playlist counts as "completely scattered":
 * an average per-feature drift of 0.35 on 0..1 scales means tracks share
 * almost no sonic identity. A tight playlist stays under ~0.10 (score > 70).
 */
export function cohesionScore(tracks: AnalyzedTrack[]): number | null {
  const withFeatures = tracks.filter(
    (t): t is AnalyzedTrack & { features: AudioFeatureSet } => t.features !== null
  );
  if (withFeatures.length < 2) return null;

  const avg = DISTANCE_KEYS.map(
    (k) => mean(withFeatures.map((t) => scaled(t.features, k))) ?? 0
  );

  const deviations = withFeatures.map((t) => {
    const ds = DISTANCE_KEYS.map((k, j) => Math.abs(scaled(t.features, k) - avg[j]));
    return mean(ds) ?? 0;
  });

  const avgDeviation = mean(deviations) ?? 0;
  const score = 100 * (1 - avgDeviation / 0.35);
  return Math.round(Math.max(0, Math.min(100, score)));
}

/** Normalized Herfindahl index: 0 = perfectly even shares, 1 = one item owns everything. */
function concentration(counts: number[]): number {
  const total = counts.reduce((s, c) => s + c, 0);
  if (total === 0 || counts.length <= 1) return 1;
  const hhi = counts.reduce((s, c) => s + (c / total) ** 2, 0);
  const minHhi = 1 / counts.length;
  return (hhi - minHhi) / (1 - minHhi);
}

/**
 * Diversity score (0..100), documented formula:
 * 1. Compute the normalized Herfindahl concentration of artist shares and of
 *    genre shares (0 = evenly spread, 1 = single artist/genre dominates).
 * 2. Blend: 60% artist concentration + 40% genre concentration — artists are
 *    weighted higher because genre data is coarser.
 * 3. Diversity = 100 * (1 - blended concentration).
 * If genre data is missing entirely, artists count 100%.
 */
export function diversityScore(
  artistCounts: CountEntry[],
  genreCounts: CountEntry[]
): number | null {
  if (artistCounts.length === 0) return null;
  const artistConc = concentration(artistCounts.map((a) => a.count));
  if (genreCounts.length === 0) {
    return Math.round(100 * (1 - artistConc));
  }
  const genreConc = concentration(genreCounts.map((g) => g.count));
  const blended = 0.6 * artistConc + 0.4 * genreConc;
  return Math.round(100 * (1 - blended));
}

/**
 * Artists holding more than OVERREP_THRESHOLD of the playlist (and at least
 * 3 tracks) are flagged as overrepresented.
 */
export const OVERREP_THRESHOLD = 0.25;

export function overrepresentedArtists(
  tracks: AnalyzedTrack[],
  artistCounts: CountEntry[]
): CountEntry[] {
  if (tracks.length === 0) return [];
  return artistCounts.filter(
    (a) => a.count >= 3 && a.count / tracks.length > OVERREP_THRESHOLD
  );
}

/**
 * Outlier detection, documented formula:
 * 1. Per feature in DISTANCE_KEYS compute playlist mean and standard deviation.
 * 2. Per track compute |z| per feature; the outlier score is the mean |z|.
 * 3. Tracks with score >= 1.5 are outliers (top `limit`, most unusual first).
 * Reasons name every feature with |z| >= 2.
 */
export const OUTLIER_Z_THRESHOLD = 1.5;

export function findOutliers(tracks: AnalyzedTrack[], limit = 8): OutlierTrack[] {
  const indexed = tracks
    .map((t, index) => ({ t, index }))
    .filter(
      (x): x is { t: AnalyzedTrack & { features: AudioFeatureSet }; index: number } =>
        x.t.features !== null
    );
  if (indexed.length < 4) return [];

  const stats = DISTANCE_KEYS.map((k) => {
    const values = indexed.map((x) => scaled(x.t.features, k));
    const m = mean(values) ?? 0;
    const variance = mean(values.map((v) => (v - m) ** 2)) ?? 0;
    return { mean: m, sd: Math.sqrt(variance) };
  });

  const FEATURE_LABEL: Record<(typeof DISTANCE_KEYS)[number], string> = {
    energy: "energy",
    valence: "mood",
    tempo: "tempo",
    danceability: "danceability",
    acousticness: "acousticness",
    instrumentalness: "instrumentalness",
  };

  const out: OutlierTrack[] = [];
  for (const { t, index } of indexed) {
    const zs = DISTANCE_KEYS.map((k, j) => {
      if (stats[j].sd === 0) return 0;
      return (scaled(t.features, k) - stats[j].mean) / stats[j].sd;
    });
    const score = mean(zs.map(Math.abs)) ?? 0;
    if (score < OUTLIER_Z_THRESHOLD) continue;
    const reasons = DISTANCE_KEYS.flatMap((k, j) => {
      if (Math.abs(zs[j]) < 2) return [];
      return [`much ${zs[j] > 0 ? "higher" : "lower"} ${FEATURE_LABEL[k]}`];
    });
    out.push({
      index,
      name: t.name,
      artist: t.artists[0]?.name ?? "Unknown",
      score: Math.round(score * 100) / 100,
      reasons: reasons.length > 0 ? reasons : ["unusual across several features"],
    });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * Mood label from average valence (happiness) and energy:
 * near the center (both within 0.45..0.55) -> "Balanced", otherwise the
 * energy/valence quadrant: Euphoric (hi/hi), Intense (hi energy, low valence),
 * Chill (low energy, hi valence), Melancholy (lo/lo).
 */
export function moodLabel(avgValence: number | null, avgEnergy: number | null): MoodLabel | null {
  if (avgValence === null || avgEnergy === null) return null;
  const centered = (v: number) => v >= 0.45 && v <= 0.55;
  if (centered(avgValence) && centered(avgEnergy)) return "Balanced";
  const happy = avgValence >= 0.5;
  const energetic = avgEnergy >= 0.5;
  if (energetic && happy) return "Euphoric";
  if (energetic && !happy) return "Intense";
  if (!energetic && happy) return "Chill";
  return "Melancholy";
}

/** Per-track mood quadrant counts (tracks without features are skipped). */
export function moodQuadrants(tracks: AnalyzedTrack[]): MoodQuadrants | null {
  const withFeatures = tracks.filter((t) => t.features !== null);
  if (withFeatures.length === 0) return null;
  const q: MoodQuadrants = { euphoric: 0, chill: 0, melancholy: 0, intense: 0 };
  for (const t of withFeatures) {
    const f = t.features!;
    const energetic = f.energy >= 0.55;
    const happy = f.valence >= 0.5;
    if (energetic && happy) q.euphoric++;
    else if (!energetic && happy) q.chill++;
    else if (!energetic && !happy) q.melancholy++;
    else q.intense++;
  }
  return q;
}
