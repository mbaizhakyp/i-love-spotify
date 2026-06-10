/**
 * Integration-style test: mocked Spotify API payloads run through the
 * mapper and the full analysis engine, end to end.
 */
import { describe, expect, it } from "vitest";
import { toAnalyzedTracks } from "@/lib/spotify/mapper";
import type {
  SpotifyArtist,
  SpotifyAudioFeatures,
  SpotifyPlaylistItem,
} from "@/lib/spotify/types";
import { analyzePlaylist, organizeTracks } from "../index";

function spotifyItem(opts: {
  id: string | null;
  name: string;
  artistId?: string;
  artistName?: string;
  explicit?: boolean;
  releaseDate?: string;
  popularity?: number;
  isLocal?: boolean;
}): SpotifyPlaylistItem {
  return {
    added_at: "2024-01-01T00:00:00Z",
    is_local: opts.isLocal ?? false,
    track: {
      id: opts.id,
      name: opts.name,
      duration_ms: 210_000,
      explicit: opts.explicit ?? false,
      popularity: opts.popularity ?? 60,
      is_local: opts.isLocal ?? false,
      external_urls: opts.id ? { spotify: `https://open.spotify.com/track/${opts.id}` } : {},
      album: {
        name: "Test Album",
        release_date: opts.releaseDate ?? "2019-06-01",
        images: [{ url: "https://img.example/cover.jpg", width: 300, height: 300 }],
      },
      artists: [{ id: opts.artistId ?? "art-1", name: opts.artistName ?? "Test Artist" }],
    },
  };
}

function feat(id: string, energy: number, valence: number, tempo: number): SpotifyAudioFeatures {
  return {
    id,
    energy,
    valence,
    tempo,
    danceability: 0.6,
    acousticness: 0.2,
    instrumentalness: 0.05,
    speechiness: 0.05,
    liveness: 0.1,
  };
}

describe("analysis pipeline with mocked Spotify data", () => {
  const items: SpotifyPlaylistItem[] = [
    spotifyItem({ id: "t1", name: "Sunrise", artistId: "a1", artistName: "Aurora", explicit: false, releaseDate: "2018-03-01" }),
    spotifyItem({ id: "t2", name: "Falling", artistId: "a1", artistName: "Aurora", explicit: true, releaseDate: "2019-07-12" }),
    spotifyItem({ id: "t3", name: "Night Drive", artistId: "a2", artistName: "Kavinsky", releaseDate: "2010-10-01" }),
    spotifyItem({ id: "t1", name: "Sunrise", artistId: "a1", artistName: "Aurora", releaseDate: "2018-03-01" }), // exact dup
    spotifyItem({ id: "t4", name: "Falling (Acoustic Version)", artistId: "a1", artistName: "Aurora", releaseDate: "2020-01-05" }), // fuzzy dup
    { added_at: null, is_local: false, track: null }, // deleted track
    spotifyItem({ id: null, name: "Garage Demo", artistId: "a3", artistName: "Me", isLocal: true }), // local file
  ];

  const artists = new Map<string, SpotifyArtist>([
    ["a1", { id: "a1", name: "Aurora", genres: ["art pop", "norwegian indie"] }],
    ["a2", { id: "a2", name: "Kavinsky", genres: ["synthwave"] }],
    ["a3", { id: "a3", name: "Me", genres: [] }],
  ]);

  const featuresMap = new Map<string, SpotifyAudioFeatures>([
    ["t1", feat("t1", 0.7, 0.8, 120)],
    ["t2", feat("t2", 0.65, 0.7, 124)],
    ["t3", feat("t3", 0.8, 0.6, 105)],
    ["t4", feat("t4", 0.3, 0.5, 90)],
  ]);

  it("maps, analyzes, and suggests end to end", () => {
    const tracks = toAnalyzedTracks(items, artists, featuresMap);
    // null track dropped, local kept
    expect(tracks).toHaveLength(6);
    expect(tracks[5].isLocal).toBe(true);
    expect(tracks[5].spotifyId).toBeNull();

    const analysis = analyzePlaylist(tracks);

    expect(analysis.totalTracks).toBe(6);
    // t1 dup (exact) + Falling/Falling (Acoustic Version) fuzzy dup
    expect(analysis.duplicateCount).toBe(2);
    expect(analysis.duplicateGroups.map((g) => g.type).sort()).toEqual([
      "exact-id",
      "title-artist",
    ]);
    expect(analysis.uniqueTrackCount).toBe(5); // t1..t4 + local
    expect(analysis.topArtists[0]).toEqual({ name: "Aurora", count: 4 });
    expect(analysis.topGenres[0].name).toBe("art pop");
    expect(analysis.explicitCount).toBe(1);
    expect(analysis.audioProfile.available).toBe(true);
    expect(analysis.audioProfile.avgEnergy).toBeGreaterThan(0);
    expect(analysis.moodLabel).not.toBeNull();
    expect(analysis.diversityScore).not.toBeNull();
    expect(analysis.cohesionScore).not.toBeNull();
    expect(analysis.yearDistribution.map((y) => y.year)).toContain(2018);
    expect(analysis.decadeDistribution.map((d) => d.decade)).toEqual([2010, 2020]);

    const dupSuggestion = analysis.suggestions.find((s) => s.action === "remove-duplicates");
    expect(dupSuggestion).toBeDefined();
    expect(dupSuggestion!.severity).toBe("high");

    // Organizing: dedupe drops 2 dups + 1 local track
    const organized = organizeTracks(tracks, "remove-duplicates");
    expect(organized.tracks).toHaveLength(3);
    expect(organized.tracks.every((t) => t.spotifyId)).toBe(true);
  });

  it("survives an empty playlist", () => {
    const analysis = analyzePlaylist([]);
    expect(analysis.totalTracks).toBe(0);
    expect(analysis.duplicateCount).toBe(0);
    expect(analysis.moodLabel).toBeNull();
    expect(analysis.suggestions.length).toBeGreaterThan(0); // "looks good" fallback
  });

  it("survives missing audio features entirely (deprecated endpoint)", () => {
    const tracks = toAnalyzedTracks(items, artists, new Map());
    const analysis = analyzePlaylist(tracks);
    expect(analysis.audioProfile.available).toBe(false);
    expect(analysis.cohesionScore).toBeNull();
    expect(analysis.outliers).toEqual([]);
    expect(analysis.duplicateCount).toBe(2); // duplicates still work
  });
});
