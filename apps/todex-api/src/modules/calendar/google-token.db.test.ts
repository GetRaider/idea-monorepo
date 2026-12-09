import "reflect-metadata";
import { randomUUID } from "crypto";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { httpClient } from "@repo/api/helpers";
import { setTokenUtil } from "better-auth/oauth2";

import { auth } from "../../auth";
import { accounts, users } from "../../db/auth-schema";
import { db, pool } from "../../db/client";
import { ensureOwnerWorkspace } from "../../db/ensure-workspace";
import { googleCalendarIntegrations, workspaces } from "../../db/schema";
import { env } from "../../env/env";
import { GoogleCalendarService } from "./google-calendar.service";

const plainAccessToken = "ya29.plain-access-token";
const plainRefreshToken = "1//plain-refresh-token";
const refreshedAccessToken = "ya29.refreshed-access-token";
const calendarScope = "https://www.googleapis.com/auth/calendar.events";
const email = `google-token-${randomUUID()}@example.com`;
let userId = "";
let workspaceId = "";

describe("Google OAuth tokens (database)", () => {
  let calendar: GoogleCalendarService;
  const post = vi.spyOn(httpClient, "post");

  beforeAll(async () => {
    env.auth.allowedEmails.add(email);
    const context = await auth.$context;
    const user = await context.internalAdapter.createUser({
      email,
      name: "Google token",
      emailVerified: true,
    });
    userId = user.id;
    const member = await ensureOwnerWorkspace(db, userId, "Google token");
    if (!member) throw new Error("workspace seed failed");
    workspaceId = member.workspaceId;
    calendar = new GoogleCalendarService(db);
    await storeGoogleAccount({
      userId,
      accessToken: plainAccessToken,
      refreshToken: plainRefreshToken,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
  });

  afterAll(async () => {
    post.mockRestore();
    vi.unstubAllGlobals();
    env.auth.allowedEmails.delete(email);
    if (workspaceId) {
      await db.delete(workspaces).where(eq(workspaces.id, workspaceId));
    }
    if (userId) await db.delete(users).where(eq(users.id, userId));
    await pool.end();
  });

  it("stores the Google tokens encrypted and returns the plaintext", async () => {
    const row = await googleRow();
    expect(row?.accessToken).not.toBe(plainAccessToken);
    expect(row?.refreshToken).not.toBe(plainRefreshToken);
    const tokens = await auth.api.getAccessToken({
      body: { accountId: row!.id, userId },
    });
    expect(tokens.accessToken).toBe(plainAccessToken);
  });

  it("refreshes an expired access token and keeps the stored value encrypted", async () => {
    await db
      .update(accounts)
      .set({ accessTokenExpiresAt: new Date(Date.now() - 60_000) })
      .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "google")));
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (!isGoogleTokenEndpoint(String(url))) {
          throw new Error(`unexpected fetch ${url}`);
        }
        return Response.json({
          access_token: refreshedAccessToken,
          expires_in: 3600,
          token_type: "Bearer",
        });
      }),
    );
    const row = await googleRow();
    const tokens = await auth.api.getAccessToken({
      body: { accountId: row!.id, userId },
    });
    expect(tokens.accessToken).toBe(refreshedAccessToken);
    const stored = await googleRow();
    expect(stored?.accessToken).not.toBe(refreshedAccessToken);
    expect(stored?.accessToken?.startsWith("ya29.")).toBe(false);
    vi.unstubAllGlobals();
  });

  it("revokes the access token and clears the Google account", async () => {
    await storeFreshToken();
    const calls: string[] = [];
    post.mockImplementation(async (request) => {
      calls.push(String(request.body));
      return { status: 200, data: {}, headers: {} };
    });
    await db.insert(googleCalendarIntegrations).values({
      userId,
      enabled: true,
      calendarId: "primary",
    });
    const status = await calendar.disconnect(userId);
    expect(calls).toEqual([`token=${encodeURIComponent(plainAccessToken)}`]);
    const row = await googleRow();
    expect(row?.accessToken).toBeNull();
    expect(row?.refreshToken).toBeNull();
    expect(row?.scope).toBeNull();
    expect(status.needsConsent).toBe(true);
    expect(status.enabled).toBe(false);
  });

  it("clears the Google account when revoke fails", async () => {
    await storeFreshToken();
    post.mockClear();
    post.mockImplementation(async () => ({ status: 400, data: {}, headers: {} }));
    const status = await calendar.disconnect(userId);
    const row = await googleRow();
    expect(row?.accessToken).toBeNull();
    expect(row?.refreshToken).toBeNull();
    expect(row?.scope).toBeNull();
    expect(status.needsConsent).toBe(true);
    expect(status.enabled).toBe(false);
    expect(post).toHaveBeenCalledOnce();
  });
});

async function storeFreshToken() {
  await db
    .delete(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "google")));
  await storeGoogleAccount({
    userId,
    accessToken: plainAccessToken,
    refreshToken: plainRefreshToken,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
  });
}

async function storeGoogleAccount(input: StoredGoogleAccount) {
  const context = (await auth.$context) as Parameters<typeof setTokenUtil>[1];
  await context.internalAdapter.createAccount({
    id: randomUUID(),
    userId: input.userId,
    providerId: "google",
    accountId: `google-${input.userId}`,
    accessToken: await setTokenUtil(input.accessToken, context),
    refreshToken: await setTokenUtil(input.refreshToken, context),
    accessTokenExpiresAt: input.expiresAt,
    scope: calendarScope,
  });
}

function isGoogleTokenEndpoint(url: string) {
  return url.startsWith("https://oauth2.googleapis.com/") && url.endsWith("/token");
}

async function googleRow() {
  const [row] = await db
    .select()
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "google")));
  return row;
}

interface StoredGoogleAccount {
  userId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}
