"use server";

import { signIn, signOut } from "@/lib/auth";

export async function signInWithSpotify() {
  await signIn("spotify", { redirectTo: "/library" });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
