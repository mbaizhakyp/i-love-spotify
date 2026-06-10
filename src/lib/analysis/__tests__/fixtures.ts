import type { AnalyzedTrack, AudioFeatureSet } from "../types";

export function features(overrides: Partial<AudioFeatureSet> = {}): AudioFeatureSet {
  return {
    danceability: 0.5,
    energy: 0.5,
    valence: 0.5,
    tempo: 120,
    acousticness: 0.3,
    instrumentalness: 0.1,
    speechiness: 0.05,
    liveness: 0.15,
    ...overrides,
  };
}

let counter = 0;

export function track(overrides: Partial<AnalyzedTrack> = {}): AnalyzedTrack {
  counter++;
  return {
    spotifyId: `track-${counter}`,
    name: `Track ${counter}`,
    artists: [{ id: `artist-${counter}`, name: `Artist ${counter}` }],
    albumName: "Album",
    albumImage: null,
    durationMs: 200_000,
    popularity: 50,
    explicit: false,
    releaseDate: "2020-01-01",
    spotifyUrl: `https://open.spotify.com/track/track-${counter}`,
    isLocal: false,
    genres: [],
    features: features(),
    ...overrides,
  };
}
