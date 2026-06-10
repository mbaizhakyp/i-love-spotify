import type { AnalyzedTrack, DuplicateGroup } from "./types";

/**
 * Normalizes a track title for fuzzy duplicate matching:
 * lowercase, strip parenthetical/bracketed suffixes and " - ..." version
 * suffixes (remaster, live, radio edit...), strip punctuation, collapse spaces.
 */
export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/\s-\s.*$/, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeArtist(name: string): string {
  return name.toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Finds duplicates two ways:
 * 1. exact-id: same Spotify track ID appears more than once.
 * 2. title-artist: same normalized title + primary artist (catches the same
 *    song re-released on different albums / remasters). Tracks already part
 *    of an exact-id group are not double-reported.
 */
export function findDuplicates(tracks: AnalyzedTrack[]): DuplicateGroup[] {
  const groups: DuplicateGroup[] = [];

  const byId = new Map<string, number[]>();
  tracks.forEach((t, i) => {
    if (!t.spotifyId) return;
    const list = byId.get(t.spotifyId) ?? [];
    list.push(i);
    byId.set(t.spotifyId, list);
  });

  const inExactGroup = new Set<number>();
  for (const [id, indices] of byId) {
    if (indices.length > 1) {
      const t = tracks[indices[0]];
      groups.push({
        type: "exact-id",
        key: id,
        name: t.name,
        artist: t.artists[0]?.name ?? "Unknown",
        indices,
      });
      indices.forEach((i) => inExactGroup.add(i));
    }
  }

  const byTitleArtist = new Map<string, number[]>();
  tracks.forEach((t, i) => {
    const title = normalizeTitle(t.name);
    const artist = normalizeArtist(t.artists[0]?.name ?? "");
    if (!title) return;
    const key = `${title}|${artist}`;
    const list = byTitleArtist.get(key) ?? [];
    list.push(i);
    byTitleArtist.set(key, list);
  });

  for (const [key, indices] of byTitleArtist) {
    if (indices.length < 2) continue;
    // Skip groups fully covered by an exact-id group.
    const extra = indices.filter((i) => !inExactGroup.has(i));
    if (extra.length === 0) continue;
    // If every index shares one Spotify ID it was already reported.
    const ids = new Set(indices.map((i) => tracks[i].spotifyId ?? `local-${i}`));
    if (ids.size === 1) continue;
    const t = tracks[indices[0]];
    groups.push({
      type: "title-artist",
      key,
      name: t.name,
      artist: t.artists[0]?.name ?? "Unknown",
      indices,
    });
  }

  return groups;
}

/**
 * Total number of removable tracks: in each group every occurrence beyond
 * the first counts as one duplicate. A track index is only counted once even
 * if it appears in multiple groups.
 */
export function countDuplicates(groups: DuplicateGroup[]): number {
  const removable = new Set<number>();
  for (const g of groups) {
    for (const idx of g.indices.slice(1)) removable.add(idx);
  }
  return removable.size;
}

/** Indices that would be removed by "remove duplicates" (keep first occurrence). */
export function duplicateIndicesToRemove(groups: DuplicateGroup[]): Set<number> {
  const removable = new Set<number>();
  for (const g of groups) {
    for (const idx of g.indices.slice(1)) removable.add(idx);
  }
  return removable;
}
