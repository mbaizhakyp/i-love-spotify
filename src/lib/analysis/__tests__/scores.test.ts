import { describe, expect, it } from "vitest";
import {
  cohesionScore,
  diversityScore,
  findOutliers,
  moodLabel,
  moodQuadrants,
  overrepresentedArtists,
} from "../scores";
import { topArtists } from "../stats";
import { features, track } from "./fixtures";

describe("cohesionScore", () => {
  it("returns 100 for identical tracks", () => {
    const f = features();
    const tracks = [track({ features: f }), track({ features: f }), track({ features: f })];
    expect(cohesionScore(tracks)).toBe(100);
  });

  it("scores a scattered playlist lower than a tight one", () => {
    const tight = [
      track({ features: features({ energy: 0.5, valence: 0.5 }) }),
      track({ features: features({ energy: 0.55, valence: 0.52 }) }),
      track({ features: features({ energy: 0.48, valence: 0.49 }) }),
    ];
    const scattered = [
      track({ features: features({ energy: 0.05, valence: 0.95, acousticness: 0.9, tempo: 60 }) }),
      track({ features: features({ energy: 0.95, valence: 0.05, acousticness: 0.05, tempo: 200 }) }),
      track({ features: features({ energy: 0.1, valence: 0.9, instrumentalness: 0.95, tempo: 70 }) }),
      track({ features: features({ energy: 0.9, valence: 0.1, danceability: 0.95, tempo: 190 }) }),
    ];
    const tightScore = cohesionScore(tight)!;
    const scatteredScore = cohesionScore(scattered)!;
    expect(tightScore).toBeGreaterThan(scatteredScore);
    expect(tightScore).toBeGreaterThan(80);
    expect(scatteredScore).toBeLessThan(50);
  });

  it("returns null when fewer than 2 tracks have features", () => {
    expect(cohesionScore([track({ features: null })])).toBeNull();
    expect(cohesionScore([])).toBeNull();
  });
});

describe("diversityScore", () => {
  it("scores even distributions higher than dominated ones", () => {
    const even = diversityScore(
      [
        { name: "A", count: 5 },
        { name: "B", count: 5 },
        { name: "C", count: 5 },
      ],
      [
        { name: "rock", count: 8 },
        { name: "pop", count: 7 },
      ]
    )!;
    const dominated = diversityScore(
      [
        { name: "A", count: 18 },
        { name: "B", count: 1 },
        { name: "C", count: 1 },
      ],
      [{ name: "rock", count: 20 }]
    )!;
    expect(even).toBeGreaterThan(dominated);
    expect(even).toBeGreaterThan(80);
    expect(dominated).toBeLessThan(30);
  });

  it("works without genre data", () => {
    const score = diversityScore(
      [
        { name: "A", count: 1 },
        { name: "B", count: 1 },
      ],
      []
    );
    expect(score).toBe(100);
  });

  it("returns null with no artists", () => {
    expect(diversityScore([], [])).toBeNull();
  });
});

describe("overrepresentedArtists", () => {
  it("flags artists over 25% with at least 3 tracks", () => {
    const drake = { id: "d", name: "Drake" };
    const tracks = [
      ...Array.from({ length: 6 }, () => track({ artists: [drake] })),
      ...Array.from({ length: 4 }, () => track()),
    ];
    const flagged = overrepresentedArtists(tracks, topArtists(tracks, Infinity));
    expect(flagged).toEqual([{ name: "Drake", count: 6 }]);
  });

  it("does not flag small playlists' 2-track artists", () => {
    const a = { id: "a", name: "A" };
    const tracks = [track({ artists: [a] }), track({ artists: [a] }), track()];
    expect(overrepresentedArtists(tracks, topArtists(tracks, Infinity))).toEqual([]);
  });
});

describe("findOutliers", () => {
  it("flags the track that sits far from the playlist center", () => {
    const normal = Array.from({ length: 10 }, () =>
      track({ features: features({ energy: 0.5, valence: 0.5, tempo: 120 }) })
    );
    const odd = track({
      name: "Screamo Interlude",
      features: features({ energy: 0.99, valence: 0.02, tempo: 210, acousticness: 0.0 }),
    });
    const outliers = findOutliers([...normal, odd]);
    expect(outliers).toHaveLength(1);
    expect(outliers[0].name).toBe("Screamo Interlude");
    expect(outliers[0].index).toBe(10);
    expect(outliers[0].reasons.length).toBeGreaterThan(0);
  });

  it("returns empty for tiny or featureless playlists", () => {
    expect(findOutliers([track(), track()])).toEqual([]);
    expect(findOutliers(Array.from({ length: 5 }, () => track({ features: null })))).toEqual([]);
  });
});

describe("moodLabel", () => {
  it("maps quadrants correctly", () => {
    expect(moodLabel(0.8, 0.8)).toBe("Euphoric");
    expect(moodLabel(0.2, 0.8)).toBe("Intense");
    expect(moodLabel(0.8, 0.2)).toBe("Chill");
    expect(moodLabel(0.2, 0.2)).toBe("Melancholy");
    expect(moodLabel(0.5, 0.5)).toBe("Balanced");
    expect(moodLabel(null, 0.5)).toBeNull();
  });
});

describe("moodQuadrants", () => {
  it("counts tracks per quadrant", () => {
    const tracks = [
      track({ features: features({ energy: 0.9, valence: 0.9 }) }), // euphoric
      track({ features: features({ energy: 0.2, valence: 0.9 }) }), // chill
      track({ features: features({ energy: 0.2, valence: 0.1 }) }), // melancholy
      track({ features: features({ energy: 0.9, valence: 0.1 }) }), // intense
      track({ features: null }),
    ];
    expect(moodQuadrants(tracks)).toEqual({ euphoric: 1, chill: 1, melancholy: 1, intense: 1 });
  });

  it("returns null without features", () => {
    expect(moodQuadrants([track({ features: null })])).toBeNull();
  });
});
