import { NextResponse } from "next/server";
import { handleApiError, requireUser } from "@/lib/api-helpers";
import { fetchUserPlaylists } from "@/lib/services/analysis-service";
import type { PlaylistsResponse } from "@/lib/api-types";

export async function GET() {
  const authed = await requireUser();
  if ("response" in authed) return authed.response;

  try {
    const playlists = await fetchUserPlaylists(authed.userId);
    return NextResponse.json<PlaylistsResponse>({ playlists });
  } catch (err) {
    return handleApiError(err);
  }
}
