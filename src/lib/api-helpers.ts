import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { SpotifyApiError } from "@/lib/spotify/client";
import { SpotifyAuthError } from "@/lib/spotify/token";
import type { ApiErrorBody } from "@/lib/api-types";

export const spotifyIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9]{10,40}$/, "Invalid Spotify ID");

export function errorResponse(status: number, body: ApiErrorBody) {
  return NextResponse.json(body, { status });
}

/** Returns the authenticated user's id or a ready-to-return 401 response. */
export async function requireUser(): Promise<{ userId: string } | { response: NextResponse }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { response: errorResponse(401, { error: "Not signed in", code: "unauthorized" }) };
  }
  return { userId };
}

/** Maps known error types to clean HTTP responses. */
export function handleApiError(err: unknown): NextResponse {
  if (err instanceof SpotifyAuthError) {
    return errorResponse(401, { error: err.message, code: "reauth" });
  }
  if (err instanceof SpotifyApiError) {
    if (err.status === 401) {
      return errorResponse(401, { error: "Spotify session expired. Please sign in again.", code: "reauth" });
    }
    if (err.status === 403) {
      return errorResponse(403, {
        error: "Spotify denied this request. Your account may be missing permissions for this app.",
        code: "forbidden",
      });
    }
    if (err.status === 404) {
      return errorResponse(404, { error: "Playlist not found on Spotify.", code: "not_found" });
    }
    return errorResponse(502, { error: "Spotify is having trouble right now. Try again shortly.", code: "spotify_error" });
  }
  console.error("Unhandled API error:", err);
  return errorResponse(500, { error: "Something went wrong on our side." });
}
