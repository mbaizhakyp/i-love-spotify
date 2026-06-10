import type { AnalyzedTrack, PlaylistAnalysis } from "./types";
import { countDuplicates, findDuplicates } from "./duplicates";
import {
  audioProfile,
  decadeDistribution,
  mean,
  popularityDistribution,
  topArtists,
  topGenres,
  uniqueArtistCount,
  yearDistribution,
} from "./stats";
import {
  cohesionScore,
  diversityScore,
  findOutliers,
  moodLabel,
  moodQuadrants,
  overrepresentedArtists,
} from "./scores";
import { buildSuggestions } from "./suggestions";

export * from "./types";
export { normalizeTitle, findDuplicates, countDuplicates } from "./duplicates";
export { organizeTracks, ORGANIZE_MODE_LABEL } from "./organize";

/**
 * Full deterministic analysis of a playlist. Pure function: no I/O.
 * Handles empty playlists, local tracks, and missing audio features.
 */
export function analyzePlaylist(tracks: AnalyzedTrack[]): PlaylistAnalysis {
  const duplicateGroups = findDuplicates(tracks);
  const duplicateCount = countDuplicates(duplicateGroups);

  const artists = topArtists(tracks);
  const allArtistCounts = topArtists(tracks, Number.POSITIVE_INFINITY);
  const genres = topGenres(tracks);
  const allGenreCounts = topGenres(tracks, Number.POSITIVE_INFINITY);

  const profile = audioProfile(tracks);
  const explicitCount = tracks.filter((t) => t.explicit).length;

  const popularityValues = tracks
    .map((t) => t.popularity)
    .filter((p): p is number => typeof p === "number");
  const avgPopularity = mean(popularityValues);

  const uniqueIds = new Set(
    tracks.map((t, i) => t.spotifyId ?? `local-${i}`)
  );

  const outliers = findOutliers(tracks);
  const overrep = overrepresentedArtists(tracks, allArtistCounts);

  const base: Omit<PlaylistAnalysis, "suggestions"> = {
    totalTracks: tracks.length,
    uniqueTrackCount: uniqueIds.size,
    duplicateCount,
    duplicateGroups,
    uniqueArtistCount: uniqueArtistCount(tracks),
    topArtists: artists,
    topGenres: genres,
    avgPopularity: avgPopularity === null ? null : Math.round(avgPopularity),
    explicitCount,
    explicitPct: tracks.length === 0 ? 0 : Math.round((explicitCount / tracks.length) * 100),
    avgDurationMs: Math.round(mean(tracks.map((t) => t.durationMs)) ?? 0),
    yearDistribution: yearDistribution(tracks),
    decadeDistribution: decadeDistribution(tracks),
    popularityDistribution: popularityDistribution(tracks),
    audioProfile: profile,
    moodLabel: moodLabel(profile.avgValence, profile.avgEnergy),
    moodQuadrants: moodQuadrants(tracks),
    diversityScore: diversityScore(allArtistCounts, allGenreCounts),
    cohesionScore: cohesionScore(tracks),
    overrepresentedArtists: overrep,
    outliers,
  };

  return { ...base, suggestions: buildSuggestions(base, tracks) };
}
