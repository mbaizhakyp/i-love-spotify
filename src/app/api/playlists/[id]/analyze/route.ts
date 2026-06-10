import { NextResponse } from "next/server";
import { errorResponse, handleApiError, requireUser, spotifyIdSchema } from "@/lib/api-helpers";
import { analyzeAndStore } from "@/lib/services/analysis-service";

export async function POST(_req: Request, ctx: RouteContext<"/api/playlists/[id]/analyze">) {
  const authed = await requireUser();
  if ("response" in authed) return authed.response;

  const { id } = await ctx.params;
  const parsed = spotifyIdSchema.safeParse(id);
  if (!parsed.success) {
    return errorResponse(400, { error: "Invalid playlist ID", code: "bad_request" });
  }

  try {
    const result = await analyzeAndStore(authed.userId, parsed.data);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
