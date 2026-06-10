import { NextResponse } from "next/server";
import { z } from "zod";
import { errorResponse, handleApiError, requireUser, spotifyIdSchema } from "@/lib/api-helpers";
import { createOrganizedPlaylist, OrganizeError } from "@/lib/services/organize-service";

const bodySchema = z.object({
  mode: z.enum([
    "remove-duplicates",
    "sort-energy-asc",
    "sort-energy-desc",
    "sort-tempo-asc",
    "sort-tempo-desc",
    "remove-outliers",
  ]),
  name: z.string().trim().min(1).max(100).optional(),
});

export async function POST(req: Request, ctx: RouteContext<"/api/playlists/[id]/organize">) {
  const authed = await requireUser();
  if ("response" in authed) return authed.response;

  const { id } = await ctx.params;
  const parsedId = spotifyIdSchema.safeParse(id);
  if (!parsedId.success) {
    return errorResponse(400, { error: "Invalid playlist ID", code: "bad_request" });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(400, { error: "Invalid JSON body", code: "bad_request" });
  }
  const parsedBody = bodySchema.safeParse(body);
  if (!parsedBody.success) {
    return errorResponse(400, {
      error: parsedBody.error.issues[0]?.message ?? "Invalid request body",
      code: "bad_request",
    });
  }

  try {
    const result = await createOrganizedPlaylist(
      authed.userId,
      parsedId.data,
      parsedBody.data.mode,
      parsedBody.data.name
    );
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof OrganizeError) {
      return errorResponse(err.status, { error: err.message, code: "bad_request" });
    }
    return handleApiError(err);
  }
}
