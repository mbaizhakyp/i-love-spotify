import { prisma } from "@/lib/db";
import { SpotifyClient } from "@/lib/spotify/client";
import { toAnalyzedTracks } from "@/lib/spotify/mapper";
import { analyzePlaylist } from "@/lib/analysis";
import type { AnalyzedTrack, PlaylistAnalysis } from "@/lib/analysis/types";
import type { AnalysisResponse, PlaylistSummaryDto } from "@/lib/api-types";
import type { SpotifyPlaylistSummary } from "@/lib/spotify/types";

function toSummaryDto(p: SpotifyPlaylistSummary): PlaylistSummaryDto {
  return {
    id: p.id,
    name: p.name,
    ownerName: p.owner?.display_name ?? p.owner?.id ?? "Unknown",
    imageUrl: p.images?.[0]?.url ?? null,
    trackTotal: p.tracks?.total ?? 0,
    isPublic: p.public,
    collaborative: Boolean(p.collaborative),
    spotifyUrl: p.external_urls?.spotify ?? null,
  };
}

export async function fetchUserPlaylists(userId: string): Promise<PlaylistSummaryDto[]> {
  const client = new SpotifyClient(userId);
  const playlists = await client.getAllPlaylists();
  return playlists.map(toSummaryDto);
}

/** Persist tracks/artists/features for an analyzed playlist. Best-effort cache. */
async function persistPlaylistData(
  playlistDbId: string,
  tracks: AnalyzedTrack[],
  genresByArtistId: Map<string, string[]>
) {
  const spotifyTracks = tracks.filter((t) => t.spotifyId !== null);

  await prisma.track.createMany({
    data: spotifyTracks.map((t) => ({
      spotifyId: t.spotifyId!,
      name: t.name,
      albumName: t.albumName,
      albumImage: t.albumImage,
      durationMs: t.durationMs,
      popularity: t.popularity,
      explicit: t.explicit,
      releaseDate: t.releaseDate,
      spotifyUrl: t.spotifyUrl,
      isLocal: false,
    })),
    skipDuplicates: true,
  });

  const artistEntries = new Map<string, string>();
  for (const t of spotifyTracks) {
    for (const a of t.artists) if (a.id) artistEntries.set(a.id, a.name);
  }
  await prisma.artist.createMany({
    data: [...artistEntries.entries()].map(([spotifyId, name]) => ({
      spotifyId,
      name,
      genres: genresByArtistId.get(spotifyId) ?? [],
    })),
    skipDuplicates: true,
  });

  const dbTracks = await prisma.track.findMany({
    where: { spotifyId: { in: spotifyTracks.map((t) => t.spotifyId!) } },
    select: { id: true, spotifyId: true },
  });
  const trackIdBySpotify = new Map(dbTracks.map((t) => [t.spotifyId, t.id]));
  const dbArtists = await prisma.artist.findMany({
    where: { spotifyId: { in: [...artistEntries.keys()] } },
    select: { id: true, spotifyId: true },
  });
  const artistIdBySpotify = new Map(dbArtists.map((a) => [a.spotifyId, a.id]));

  const trackArtistRows: { trackId: string; artistId: string; position: number }[] = [];
  const seenPair = new Set<string>();
  for (const t of spotifyTracks) {
    const trackId = trackIdBySpotify.get(t.spotifyId!);
    if (!trackId) continue;
    t.artists.forEach((a, position) => {
      const artistId = a.id ? artistIdBySpotify.get(a.id) : undefined;
      if (!artistId) return;
      const key = `${trackId}|${artistId}`;
      if (seenPair.has(key)) return;
      seenPair.add(key);
      trackArtistRows.push({ trackId, artistId, position });
    });
  }
  await prisma.trackArtist.createMany({ data: trackArtistRows, skipDuplicates: true });

  await prisma.audioFeatures.createMany({
    data: spotifyTracks
      .filter((t) => t.features !== null)
      .map((t) => ({
        trackId: trackIdBySpotify.get(t.spotifyId!)!,
        ...t.features!,
      }))
      .filter((r) => r.trackId),
    skipDuplicates: true,
  });

  // Snapshot playlist membership: replace previous positions.
  await prisma.playlistTrack.deleteMany({ where: { playlistId: playlistDbId } });
  await prisma.playlistTrack.createMany({
    data: tracks.flatMap((t, position) => {
      const trackId = t.spotifyId ? trackIdBySpotify.get(t.spotifyId) : undefined;
      return trackId ? [{ playlistId: playlistDbId, trackId, position }] : [];
    }),
    skipDuplicates: true,
  });
}

/**
 * Full analysis pipeline: fetch playlist + tracks + artists + audio features
 * from Spotify, persist to the database, run the analysis engine, store the
 * run, and return the dashboard payload.
 */
export async function analyzeAndStore(
  userId: string,
  spotifyPlaylistId: string
): Promise<AnalysisResponse> {
  const client = new SpotifyClient(userId);

  const playlist = await client.getPlaylist(spotifyPlaylistId);
  const items = await client.getAllPlaylistItems(spotifyPlaylistId);

  const artistIds = [
    ...new Set(
      items.flatMap((i) => i.track?.artists.map((a) => a.id).filter((x): x is string => !!x) ?? [])
    ),
  ];
  const trackIds = [
    ...new Set(
      items.map((i) => i.track?.id).filter((x): x is string => !!x)
    ),
  ];

  const [artists, featuresMap] = await Promise.all([
    client.getArtists(artistIds),
    client.getAudioFeatures(trackIds),
  ]);
  const artistsById = new Map(artists.map((a) => [a.id, a]));

  const tracks = toAnalyzedTracks(items, artistsById, featuresMap);
  const analysis = analyzePlaylist(tracks);

  const dbPlaylist = await prisma.playlist.upsert({
    where: { userId_spotifyId: { userId, spotifyId: playlist.id } },
    create: {
      userId,
      spotifyId: playlist.id,
      name: playlist.name,
      ownerName: playlist.owner?.display_name ?? null,
      imageUrl: playlist.images?.[0]?.url ?? null,
      isPublic: playlist.public,
      snapshotId: playlist.snapshot_id,
      trackTotal: tracks.length,
    },
    update: {
      name: playlist.name,
      ownerName: playlist.owner?.display_name ?? null,
      imageUrl: playlist.images?.[0]?.url ?? null,
      isPublic: playlist.public,
      snapshotId: playlist.snapshot_id,
      trackTotal: tracks.length,
    },
  });

  const genresByArtistId = new Map(artists.map((a) => [a.id, a.genres]));
  await persistPlaylistData(dbPlaylist.id, tracks, genresByArtistId);

  const run = await prisma.analysisRun.create({
    data: {
      playlistId: dbPlaylist.id,
      userId,
      snapshotId: playlist.snapshot_id,
      trackCount: tracks.length,
      result: JSON.parse(JSON.stringify({ analysis, tracks })),
    },
  });

  return {
    playlist: toSummaryDto(playlist),
    analysis,
    tracks,
    analyzedAt: run.createdAt.toISOString(),
  };
}

/** Latest stored analysis for a playlist, or null if never analyzed. */
export async function getStoredAnalysis(
  userId: string,
  spotifyPlaylistId: string
): Promise<AnalysisResponse | null> {
  const dbPlaylist = await prisma.playlist.findUnique({
    where: { userId_spotifyId: { userId, spotifyId: spotifyPlaylistId } },
  });
  if (!dbPlaylist) return null;

  const run = await prisma.analysisRun.findFirst({
    where: { playlistId: dbPlaylist.id },
    orderBy: { createdAt: "desc" },
  });
  if (!run) return null;

  const result = run.result as unknown as { analysis: PlaylistAnalysis; tracks: AnalyzedTrack[] };
  return {
    playlist: {
      id: dbPlaylist.spotifyId,
      name: dbPlaylist.name,
      ownerName: dbPlaylist.ownerName ?? "Unknown",
      imageUrl: dbPlaylist.imageUrl,
      trackTotal: dbPlaylist.trackTotal,
      isPublic: dbPlaylist.isPublic,
      collaborative: false,
      spotifyUrl: `https://open.spotify.com/playlist/${dbPlaylist.spotifyId}`,
    },
    analysis: result.analysis,
    tracks: result.tracks,
    analyzedAt: run.createdAt.toISOString(),
  };
}
