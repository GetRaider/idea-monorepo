import { apiKeyClient } from "@better-auth/api-key/client";
import { createAuthClient } from "better-auth/react";

import { env } from "./env";

export const authClient = createAuthClient({
  baseURL: env.api.baseUrl,
  plugins: [apiKeyClient()],
  fetchOptions: {
    credentials: "include",
  },
});

type AuthClient = typeof authClient;

export const useSession: AuthClient["useSession"] = authClient.useSession;
export const signIn: AuthClient["signIn"] = authClient.signIn;
export const signOut: AuthClient["signOut"] = authClient.signOut;
export const linkSocial: AuthClient["linkSocial"] = authClient.linkSocial;

/** Signs out on this device and leaves for the sign-in page. */
export async function leaveTodex() {
  await authClient.signOut();
  window.location.replace("/sign-in");
}

export async function updateProfile(profile: ProfileChange) {
  const result = await authClient.updateUser(profile);
  if (result.error) {
    throw new Error(result.error.message ?? "Could not save the profile");
  }
}

/** The server only accepts this soon after a sign-in. */
export async function deleteAccount() {
  const result = await authClient.deleteUser();
  if (result.error?.code === "SESSION_EXPIRED") {
    throw new Error("Sign out and in again, then delete the account.");
  }
  if (result.error) {
    throw new Error(result.error.message ?? "Could not delete the account");
  }
  window.location.replace("/sign-in");
}

interface ProfileChange {
  name?: string;
  image?: string | null;
}
