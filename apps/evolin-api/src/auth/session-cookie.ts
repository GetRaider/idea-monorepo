import type { Response } from "express";

import { env } from "../env/env";

export const SESSION_COOKIE = "evolin_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export function readSessionCookie(header: string | undefined): string | null {
  if (!header) return null;

  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const name = part.slice(0, separator).trim();
    if (name !== SESSION_COOKIE) continue;
    return decodeURIComponent(part.slice(separator + 1).trim());
  }

  return null;
}

export function setSessionCookie(response: Response, token: string): void {
  const secure = env.nodeEnv === "production" ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${SESSION_MAX_AGE_SECONDS}; SameSite=Lax${secure}`,
  );
}

export function clearSessionCookie(response: Response): void {
  const secure = env.nodeEnv === "production" ? "; Secure" : "";
  response.setHeader(
    "Set-Cookie",
    `${SESSION_COOKIE}=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${secure}`,
  );
}
