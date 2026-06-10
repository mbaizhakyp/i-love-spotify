import type { AnalyzedTrack, PlaylistAnalysis, Suggestion } from "./types";
import { duplicateIndicesToRemove } from "./duplicates";

type AnalysisForSuggestions = Omit<PlaylistAnalysis, "suggestions">;

/**
 * Rule-based organization suggestions. Each one is actionable, explains why
 * it exists, and (where possible) maps to an organize mode the user can apply.
 */
export function buildSuggestions(
  analysis: AnalysisForSuggestions,
  tracks: AnalyzedTrack[]
): Suggestion[] {
  const out: Suggestion[] = [];

  if (analysis.duplicateCount > 0) {
    const affected = [...duplicateIndicesToRemove(analysis.duplicateGroups)].sort((a, b) => a - b);
    out.push({
      id: "remove-duplicates",
      title: `Remove ${analysis.duplicateCount} duplicate track${analysis.duplicateCount > 1 ? "s" : ""}`,
      explanation: `${analysis.duplicateCount} track${analysis.duplicateCount > 1 ? "s appear" : " appears"} more than once (same song or a re-release of it). Removing repeats trims the playlist to ${analysis.totalTracks - analysis.duplicateCount} unique tracks.`,
      severity: "high",
      affectedTrackIndices: affected,
      action: "remove-duplicates",
    });
  }

  const energies = tracks
    .map((t) => t.features?.energy)
    .filter((v): v is number => typeof v === "number");
  if (energies.length >= 4) {
    const spread = Math.max(...energies) - Math.min(...energies);
    const high = energies.filter((e) => e >= 0.7).length / energies.length;
    const low = energies.filter((e) => e <= 0.35).length / energies.length;

    if (high >= 0.3 && low >= 0.3) {
      out.push({
        id: "split-energy",
        title: "This playlist mixes high-energy and low-energy tracks",
        explanation: `${Math.round(high * 100)}% of tracks are high energy and ${Math.round(low * 100)}% are low energy. Consider splitting it into two playlists, or sort by energy so the transitions feel intentional.`,
        severity: "medium",
        action: "sort-energy-asc",
      });
    } else if (spread > 0.5) {
      out.push({
        id: "sort-energy",
        title: "Sort by energy for a smoother flow",
        explanation: `Energy swings ${Math.round(spread * 100)} points across this playlist. Ordering tracks low-to-high builds a natural ramp instead of jarring jumps.`,
        severity: "medium",
        action: "sort-energy-asc",
      });
    }
  }

  const tempos = tracks
    .map((t) => t.features?.tempo)
    .filter((v): v is number => typeof v === "number");
  if (tempos.length >= 4) {
    const spread = Math.max(...tempos) - Math.min(...tempos);
    if (spread > 60) {
      out.push({
        id: "sort-tempo",
        title: "Sort by tempo to smooth transitions",
        explanation: `Tempo ranges ${Math.round(Math.min(...tempos))}–${Math.round(Math.max(...tempos))} BPM. Grouping similar tempos makes back-to-back tracks blend better.`,
        severity: "low",
        action: "sort-tempo-asc",
      });
    }
  }

  for (const artist of analysis.overrepresentedArtists) {
    const pct = Math.round((artist.count / Math.max(1, analysis.totalTracks)) * 100);
    out.push({
      id: `diversify-${artist.name}`,
      title: `Dominated by ${artist.name}`,
      explanation: `${artist.name} appears on ${artist.count} tracks — ${pct}% of the playlist. Consider diversifying with similar artists, or embrace it and rename this an artist mix.`,
      severity: "medium",
    });
  }

  if (analysis.outliers.length >= 2) {
    out.push({
      id: "remove-outliers",
      title: `${analysis.outliers.length} tracks are mood outliers`,
      explanation: `These tracks sit far from the playlist's sonic center (energy, mood, tempo). Removing them makes the playlist feel more cohesive — or keep them if the variety is the point.`,
      severity: "medium",
      affectedTrackIndices: analysis.outliers.map((o) => o.index),
      action: "remove-outliers",
    });
  }

  if (analysis.explicitCount > 0) {
    out.push({
      id: "explicit-info",
      title: `${analysis.explicitCount} explicit track${analysis.explicitCount > 1 ? "s" : ""} flagged`,
      explanation: `${analysis.explicitPct}% of this playlist is marked explicit — good to know before sharing it or playing it in mixed company.`,
      severity: "low",
      affectedTrackIndices: tracks.flatMap((t, i) => (t.explicit ? [i] : [])),
    });
  }

  if (
    out.length === 0 ||
    (analysis.cohesionScore !== null && analysis.cohesionScore >= 75 && analysis.duplicateCount === 0)
  ) {
    out.push({
      id: "looks-good",
      title: "This playlist is in great shape",
      explanation: `No duplicates${analysis.cohesionScore !== null ? ` and a cohesion score of ${analysis.cohesionScore}/100` : ""} — it already plays like a deliberate set. You can still re-sort it by energy or tempo for a different arc.`,
      severity: "low",
    });
  }

  const order = { high: 0, medium: 1, low: 2 };
  return out.sort((a, b) => order[a.severity] - order[b.severity]);
}
