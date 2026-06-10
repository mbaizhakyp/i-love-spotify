import { describe, expect, it } from "vitest";
import {
  audioProfile,
  decadeDistribution,
  featureAverage,
  popularityDistribution,
  topArtists,
  topGenres,
  yearDistribution,
} from "../stats";
import { features, track } from "./fixtures";

describe("topArtists", () => {
  it("counts appearances and sorts descending", () => {
    const drake = { id: "d", name: "Drake" };
    const sza = { id: "s", name: "SZA" };
    const tracks = [
      track({ artists: [drake] }),
      track({ artists: [drake] }),
      track({ artists: [sza] }),
      track({ artists: [drake, sza] }), // both credited
    ];
    expect(topArtists(tracks)).toEqual([
      { name: "Drake", count: 3 },
      { name: "SZA", count: 2 },
    ]);
  });

  it("breaks ties alphabetically and respects the limit", () => {
    const tracks = [
      track({ artists: [{ id: "1", name: "Zed" }] }),
      track({ artists: [{ id: "2", name: "Abba" }] }),
    ];
    expect(topArtists(tracks, 1)).toEqual([{ name: "Abba", count: 1 }]);
  });
});

describe("topGenres", () => {
  it("counts each genre once per track", () => {
    const tracks = [
      track({ genres: ["indie pop", "indie pop", "rock"] }), // dupes within a track ignored
      track({ genres: ["indie pop"] }),
      track({ genres: [] }),
    ];
    expect(topGenres(tracks)).toEqual([
      { name: "indie pop", count: 2 },
      { name: "rock", count: 1 },
    ]);
  });
});

describe("featureAverage / audioProfile", () => {
  it("averages only tracks that have features", () => {
    const tracks = [
      track({ features: features({ energy: 0.2 }) }),
      track({ features: features({ energy: 0.8 }) }),
      track({ features: null }),
    ];
    expect(featureAverage(tracks, "energy")).toBeCloseTo(0.5);
    const profile = audioProfile(tracks);
    expect(profile.available).toBe(true);
    expect(profile.coverage).toBeCloseTo(2 / 3, 1);
    expect(profile.avgEnergy).toBeCloseTo(0.5);
  });

  it("reports unavailable when no track has features", () => {
    const profile = audioProfile([track({ features: null })]);
    expect(profile.available).toBe(false);
    expect(profile.avgEnergy).toBeNull();
    expect(profile.avgTempo).toBeNull();
  });

  it("handles empty playlists", () => {
    const profile = audioProfile([]);
    expect(profile.available).toBe(false);
    expect(profile.coverage).toBe(0);
  });
});

describe("year/decade distribution", () => {
  it("buckets release years and decades", () => {
    const tracks = [
      track({ releaseDate: "1999-05-01" }),
      track({ releaseDate: "1999" }),
      track({ releaseDate: "2003-11-20" }),
      track({ releaseDate: null }),
    ];
    expect(yearDistribution(tracks)).toEqual([
      { year: 1999, count: 2 },
      { year: 2003, count: 1 },
    ]);
    expect(decadeDistribution(tracks)).toEqual([
      { decade: 1990, count: 2 },
      { decade: 2000, count: 1 },
    ]);
  });

  it("ignores malformed release dates", () => {
    expect(yearDistribution([track({ releaseDate: "0000" })])).toEqual([]);
  });
});

describe("popularityDistribution", () => {
  it("builds 10-point buckets including the 100 edge", () => {
    const tracks = [
      track({ popularity: 0 }),
      track({ popularity: 9 }),
      track({ popularity: 95 }),
      track({ popularity: 100 }),
      track({ popularity: null }),
    ];
    const dist = popularityDistribution(tracks);
    expect(dist).toHaveLength(10);
    expect(dist[0]).toEqual({ from: 0, count: 2 });
    expect(dist[9]).toEqual({ from: 90, count: 2 });
  });
});
