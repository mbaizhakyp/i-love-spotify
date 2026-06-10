import { prisma } from "@/lib/db";

const TOKEN_ENDPOINT = "https://accounts.spotify.com/api/token";

/** Refresh skew: treat tokens expiring within this window as already expired. */
const EXPIRY_SKEW_SECONDS = 60;

export class SpotifyAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SpotifyAuthError";
  }
}

/**
 * Returns a valid Spotify access token for the given user, refreshing it via
 * the stored refresh token when expired. Tokens never leave the server.
 */
export async function getSpotifyAccessToken(userId: string): Promise<string> {
  const account = await prisma.account.findFirst({
    where: { userId, provider: "spotify" },
  });
  if (!account?.access_token) {
    throw new SpotifyAuthError("No Spotify account linked. Please sign in again.");
  }

  const now = Math.floor(Date.now() / 1000);
  const isExpired = !account.expires_at || account.expires_at <= now + EXPIRY_SKEW_SECONDS;
  if (!isExpired) return account.access_token;

  if (!account.refresh_token) {
    throw new SpotifyAuthError("Spotify session expired and no refresh token is available. Please sign in again.");
  }

  const basic = Buffer.from(
    `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
  ).toString("base64");

  const res = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: account.refresh_token,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new SpotifyAuthError(`Failed to refresh Spotify token (${res.status}). Please sign in again.`);
  }

  const data: {
    access_token: string;
    expires_in: number;
    refresh_token?: string;
    scope?: string;
  } = await res.json();

  await prisma.account.update({
    where: { id: account.id },
    data: {
      access_token: data.access_token,
      expires_at: Math.floor(Date.now() / 1000) + data.expires_in,
      // Spotify only sometimes rotates the refresh token.
      refresh_token: data.refresh_token ?? account.refresh_token,
      scope: data.scope ?? account.scope,
    },
  });

  return data.access_token;
}
