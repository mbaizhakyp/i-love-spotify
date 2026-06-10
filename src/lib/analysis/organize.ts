import type { AnalyzedTrack, OrganizeMode } from "./types";
import { duplicateIndicesToRemove, findDuplicates } from "./duplicates";
import { findOutliers } from "./scores";

export interface OrganizeResult {
  /** Tracks of the new playlist, in final order. */
  tracks: AnalyzedTrack[];
  /** 0-based source positions that were removed (empty for pure sorts). */
  removedIndices: number[];
}

/**
 * Applies an organization mode to a track list. Pure and deterministic.
 * - Sorts are stable; tracks without audio features keep their relative
 *   order and sink to the end so the sorted section stays meaningful.
 * - Local/unavailable tracks (no Spotify ID) are always dropped because they
 *   cannot be added to a new Spotify playlist.
 */
export function organizeTracks(tracks: AnalyzedTrack[], mode: OrganizeMode): OrganizeResult {
  const removed = new Set<number>();

  tracks.forEach((t, i) => {
    if (!t.spotifyId) removed.add(i);
  });

  if (mode === "remove-duplicates") {
    const groups = findDuplicates(tracks);
    for (const idx of duplicateIndicesToRemove(groups)) removed.add(idx);
  } else if (mode === "remove-outliers") {
    for (const o of findOutliers(tracks)) removed.add(o.index);
  }

  let kept = tracks
    .map((t, i) => ({ t, i }))
    .filter(({ i }) => !removed.has(i));

  const bySortKey = (key: "energy" | "tempo", dir: 1 | -1) => {
    const value = (x: { t: AnalyzedTrack }) => x.t.features?.[key];
    kept = [...kept].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      if (va === undefined && vb === undefined) return a.i - b.i; // stable
      if (va === undefined) return 1; // featureless tracks sink to the end
      if (vb === undefined) return -1;
      return (va - vb) * dir || a.i - b.i;
    });
  };

  switch (mode) {
    case "sort-energy-asc":
      bySortKey("energy", 1);
      break;
    case "sort-energy-desc":
      bySortKey("energy", -1);
      break;
    case "sort-tempo-asc":
      bySortKey("tempo", 1);
      break;
    case "sort-tempo-desc":
      bySortKey("tempo", -1);
      break;
    default:
      break;
  }

  return {
    tracks: kept.map(({ t }) => t),
    removedIndices: [...removed].sort((a, b) => a - b),
  };
}

export const ORGANIZE_MODE_LABEL: Record<OrganizeMode, string> = {
  "remove-duplicates": "Remove duplicates",
  "sort-energy-asc": "Sort by energy (low → high)",
  "sort-energy-desc": "Sort by energy (high → low)",
  "sort-tempo-asc": "Sort by tempo (slow → fast)",
  "sort-tempo-desc": "Sort by tempo (fast → slow)",
  "remove-outliers": "Remove outliers",
};
