import { describe, expect, it } from "vitest";
import { organizeTracks } from "../organize";
import { features, track } from "./fixtures";

describe("organizeTracks", () => {
  it("removes duplicates keeping the first occurrence", () => {
    const a = track({ spotifyId: "same", name: "Echo" });
    const b = track();
    const result = organizeTracks([a, b, { ...a }], "remove-duplicates");
    expect(result.tracks.map((t) => t.spotifyId)).toEqual(["same", b.spotifyId]);
    expect(result.removedIndices).toEqual([2]);
  });

  it("sorts by energy ascending and descending", () => {
    const lo = track({ name: "lo", features: features({ energy: 0.1 }) });
    const mid = track({ name: "mid", features: features({ energy: 0.5 }) });
    const hi = track({ name: "hi", features: features({ energy: 0.9 }) });
    expect(
      organizeTracks([mid, hi, lo], "sort-energy-asc").tracks.map((t) => t.name)
    ).toEqual(["lo", "mid", "hi"]);
    expect(
      organizeTracks([mid, hi, lo], "sort-energy-desc").tracks.map((t) => t.name)
    ).toEqual(["hi", "mid", "lo"]);
  });

  it("sorts by tempo and keeps featureless tracks at the end in original order", () => {
    const fast = track({ name: "fast", features: features({ tempo: 180 }) });
    const slow = track({ name: "slow", features: features({ tempo: 70 }) });
    const noF1 = track({ name: "noF1", features: null });
    const noF2 = track({ name: "noF2", features: null });
    const result = organizeTracks([noF1, fast, noF2, slow], "sort-tempo-asc");
    expect(result.tracks.map((t) => t.name)).toEqual(["slow", "fast", "noF1", "noF2"]);
  });

  it("is a stable sort for equal values", () => {
    const a = track({ name: "a", features: features({ energy: 0.5 }) });
    const b = track({ name: "b", features: features({ energy: 0.5 }) });
    const result = organizeTracks([a, b], "sort-energy-asc");
    expect(result.tracks.map((t) => t.name)).toEqual(["a", "b"]);
  });

  it("removes outliers", () => {
    const normal = Array.from({ length: 10 }, (_, i) =>
      track({ name: `n${i}`, features: features({ energy: 0.5, tempo: 120 }) })
    );
    const odd = track({
      name: "odd",
      features: features({ energy: 0.99, valence: 0.01, tempo: 220 }),
    });
    const result = organizeTracks([...normal, odd], "remove-outliers");
    expect(result.tracks.map((t) => t.name)).not.toContain("odd");
    expect(result.removedIndices).toEqual([10]);
  });

  it("always drops local tracks that cannot be re-added via the API", () => {
    const local = track({ spotifyId: null, isLocal: true });
    const normal = track();
    const result = organizeTracks([local, normal], "sort-energy-asc");
    expect(result.tracks).toHaveLength(1);
    expect(result.removedIndices).toEqual([0]);
  });

  it("handles empty playlists", () => {
    const result = organizeTracks([], "remove-duplicates");
    expect(result.tracks).toEqual([]);
    expect(result.removedIndices).toEqual([]);
  });
});
