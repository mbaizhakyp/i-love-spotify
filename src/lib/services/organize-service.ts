import { prisma } from "@/lib/db";
import { SpotifyClient } from "@/lib/spotify/client";
import { organizeTracks, ORGANIZE_MODE_LABEL } from "@/lib/analysis";
import type { OrganizeMode } from "@/lib/analysis/types";
import type { OrganizeResponse } from "@/lib/api-types";
import { getStoredAnalysis } from "./analysis-service";

export class OrganizeError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
    this.name = "OrganizeError";
  }
}

/**
 * Creates a new Spotify playlist from the latest stored analysis of the
 * source playlist, applying the chosen organization mode. The original
 * playlist is never modified.
 */
export async function createOrganizedPlaylist(
  userId: string,
  spotifyPlaylistId: string,
  mode: OrganizeMode,
  customName?: string
): Promise<OrganizeResponse> {
  const stored = await getStoredAnalysis(userId, spotifyPlaylistId);
  if (!stored) {
    throw new OrganizeError("Analyze this playlist before organizing it.", 409);
  }

  const { tracks: organized, removedIndices } = organizeTracks(stored.tracks, mode);
  if (organized.length === 0) {
    throw new OrganizeError("Nothing to add: the organized playlist would be empty.", 422);
  }

  const client = new SpotifyClient(userId);
  const profile = await client.getProfile();

  const name = (customName?.trim() || `${stored.playlist.name} — Organized by PlaylistIQ`).slice(0, 100);
  const description = `${ORGANIZE_MODE_LABEL[mode]} · Created from "${stored.playlist.name}" by PlaylistIQ`.slice(0, 300);

  const created = await client.createPlaylist(profile.id, name, description);
  const uris = organized.map((t) => `spotify:track:${t.spotifyId}`);
  await client.addTracksToPlaylist(created.id, uris);

  const dbPlaylist = await prisma.playlist.findUnique({
    where: { userId_spotifyId: { userId, spotifyId: spotifyPlaylistId } },
  });

  if (dbPlaylist) {
    await prisma.organizedPlaylist.create({
      data: {
        userId,
        sourcePlaylistId: dbPlaylist.id,
        spotifyId: created.id,
        name,
        mode,
        trackCount: organized.length,
        spotifyUrl: created.external_urls?.spotify ?? null,
      },
    });
  }

  return {
    spotifyId: created.id,
    spotifyUrl: created.external_urls?.spotify ?? `https://open.spotify.com/playlist/${created.id}`,
    name,
    trackCount: organized.length,
    removedCount: removedIndices.length,
  };
}
