import { describe, expect, it } from "vitest";
import { countDuplicates, findDuplicates, normalizeTitle } from "../duplicates";
import { track } from "./fixtures";

describe("normalizeTitle", () => {
  it("lowercases and strips punctuation", () => {
    expect(normalizeTitle("Hey, Jude!")).toBe("hey jude");
  });

  it("strips parenthetical and bracketed suffixes", () => {
    expect(normalizeTitle("One More Time (Radio Edit)")).toBe("one more time");
    expect(normalizeTitle("One More Time [Live]")).toBe("one more time");
  });

  it("strips ' - ' version suffixes", () => {
    expect(normalizeTitle("Africa - 2018 Remaster")).toBe("africa");
  });

  it("keeps unicode letters", () => {
    expect(normalizeTitle("Désolé")).toBe("désolé");
  });
});

describe("findDuplicates", () => {
  it("returns no groups for unique tracks", () => {
    const tracks = [track(), track(), track()];
    expect(findDuplicates(tracks)).toEqual([]);
  });

  it("detects exact Spotify ID duplicates", () => {
    const a = track({ spotifyId: "same-id", name: "Song A" });
    const dup = { ...a };
    const tracks = [a, track(), dup];
    const groups = findDuplicates(tracks);
    expect(groups).toHaveLength(1);
    expect(groups[0].type).toBe("exact-id");
    expect(groups[0].indices).toEqual([0, 2]);
  });

  it("detects title+artist duplicates across different IDs", () => {
    const a = track({
      spotifyId: "id-1",
      name: "Dreams",
      artists: [{ id: "x", name: "Fleetwood Mac" }],
    });
    const b = track({
      spotifyId: "id-2",
      name: "Dreams - 2004 Remaster",
      artists: [{ id: "x", name: "Fleetwood Mac" }],
    });
    const groups = findDuplicates([a, track(), b]);
    expect(groups).toHaveLength(1);
    expect(groups[0].type).toBe("title-artist");
    expect(groups[0].indices).toEqual([0, 2]);
  });

  it("does not match the same title by different artists", () => {
    const a = track({ name: "Dreams", artists: [{ id: "1", name: "Fleetwood Mac" }] });
    const b = track({ name: "Dreams", artists: [{ id: "2", name: "The Cranberries" }] });
    expect(findDuplicates([a, b])).toEqual([]);
  });

  it("does not double-report exact-id groups as title-artist groups", () => {
    const a = track({ spotifyId: "same", name: "Echo" });
    const dup = { ...a };
    const groups = findDuplicates([a, dup]);
    expect(groups).toHaveLength(1);
    expect(groups[0].type).toBe("exact-id");
  });

  it("handles local tracks without Spotify IDs", () => {
    const a = track({ spotifyId: null, name: "Home Recording", isLocal: true });
    const b = track({ spotifyId: null, name: "Home Recording", isLocal: true, artists: a.artists });
    const groups = findDuplicates([a, b]);
    expect(groups).toHaveLength(1);
    expect(groups[0].type).toBe("title-artist");
  });
});

describe("countDuplicates", () => {
  it("counts each extra occurrence once", () => {
    const a = track({ spotifyId: "same", name: "Echo" });
    const groups = findDuplicates([a, { ...a }, { ...a }]);
    expect(countDuplicates(groups)).toBe(2);
  });

  it("returns 0 for no groups", () => {
    expect(countDuplicates([])).toBe(0);
  });
});
