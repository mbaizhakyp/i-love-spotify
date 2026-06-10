import { NextResponse } from "next/server";
import { errorResponse, handleApiError, requireUser, spotifyIdSchema } from "@/lib/api-helpers";
import { getStoredAnalysis } from "@/lib/services/analysis-service";

export async function GET(_req: Request, ctx: RouteContext<"/api/playlists/[id]/analysis">) {
  const authed = await requireUser();
  if ("response" in authed) return authed.response;

  const { id } = await ctx.params;
  const parsed = spotifyIdSchema.safeParse(id);
  if (!parsed.success) {
    return errorResponse(400, { error: "Invalid playlist ID", code: "bad_request" });
  }

  try {
    const stored = await getStoredAnalysis(authed.userId, parsed.data);
    if (!stored) {
      return errorResponse(404, { error: "No analysis yet for this playlist", code: "not_found" });
    }
    return NextResponse.json(stored);
  } catch (err) {
    return handleApiError(err);
  }
}
