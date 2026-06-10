import NextAuth from "next-auth";
import Spotify from "next-auth/providers/spotify";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/db";

/**
 * Spotify scopes required by PlaylistIQ:
 * - user-read-email / user-read-private: read user profile
 * - playlist-read-private / playlist-read-collaborative: browse playlists
 * - playlist-modify-public / playlist-modify-private: create organized playlists
 */
export const SPOTIFY_SCOPES = [
  "user-read-email",
  "user-read-private",
  "playlist-read-private",
  "playlist-read-collaborative",
  "playlist-modify-public",
  "playlist-modify-private",
].join(" ");

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "database" },
  providers: [
    Spotify({
      clientId: process.env.SPOTIFY_CLIENT_ID,
      clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
      authorization: {
        url: "https://accounts.spotify.com/authorize",
        params: { scope: SPOTIFY_SCOPES },
      },
    }),
  ],
  callbacks: {
    // Tokens stay in the Account table server-side; the session object sent
    // to the client only ever contains user id/name/email/image.
    async session({ session, user }) {
      session.user.id = user.id;
      return session;
    },
  },
  events: {
    // On re-login, Spotify returns fresh tokens — persist them over stale ones.
    async signIn({ user, account }) {
      if (!account || account.provider !== "spotify") return;
      await prisma.account.updateMany({
        where: { provider: "spotify", providerAccountId: account.providerAccountId, userId: user.id },
        data: {
          access_token: account.access_token,
          refresh_token: account.refresh_token ?? undefined,
          expires_at: account.expires_at,
          scope: account.scope,
        },
      });
    },
  },
  pages: {
    signIn: "/",
  },
});
