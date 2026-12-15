import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { eq } from "drizzle-orm";

import { LOCAL_USER_EMAIL, type CurrentUser } from "@repo/evolin-shared";

import { DATABASE, type Database } from "../database/database.module";
import { sessions, users } from "../database/schema";
import { ApiError } from "../http/api-error";
import {
  hashPassword,
  hashSessionToken,
  newSessionToken,
  verifyPassword,
} from "./password";

const LOCAL_USER_ID = "00000000-0000-4000-8000-000000000001";
const LOCAL_USER_PASSWORD = "evolin-local";
const LOCAL_USER_NAME = "Local";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(@Inject(DATABASE) private readonly database: Database) {}

  async onModuleInit(): Promise<void> {
    const existing = await this.database
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, LOCAL_USER_EMAIL))
      .limit(1);

    if (!existing[0]) {
      await this.database.insert(users).values({
        id: LOCAL_USER_ID,
        email: LOCAL_USER_EMAIL,
        displayName: LOCAL_USER_NAME,
        passwordHash: hashPassword(LOCAL_USER_PASSWORD),
      });
    }
  }

  async signUp(input: {
    email: string;
    password: string;
    displayName: string;
  }): Promise<{ user: CurrentUser; token: string }> {
    try {
      const inserted = await this.database
        .insert(users)
        .values({
          id: crypto.randomUUID(),
          email: input.email,
          displayName: input.displayName,
          passwordHash: hashPassword(input.password),
        })
        .returning({
          id: users.id,
          email: users.email,
          displayName: users.displayName,
        });
      const user = inserted[0];
      if (!user) throw new Error("User insert returned no row");
      return { user, token: await this.createSession(user.id) };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ApiError(
          409,
          "EMAIL_TAKEN",
          "An account with that email already exists.",
        );
      }
      throw error;
    }
  }

  async signIn(input: {
    email: string;
    password: string;
  }): Promise<{ user: CurrentUser; token: string }> {
    const rows = await this.database
      .select()
      .from(users)
      .where(eq(users.email, input.email))
      .limit(1);
    const user = rows[0];
    if (!user || !verifyPassword(input.password, user.passwordHash)) {
      throw new ApiError(
        401,
        "INVALID_CREDENTIALS",
        "Email or password is wrong.",
      );
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
      },
      token: await this.createSession(user.id),
    };
  }

  async signOut(token: string | null): Promise<void> {
    if (!token) return;
    await this.database
      .delete(sessions)
      .where(eq(sessions.tokenHash, hashSessionToken(token)));
  }

  async userFromToken(token: string | null): Promise<CurrentUser | null> {
    if (!token) return null;

    const rows = await this.database
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        expiresAt: sessions.expiresAt,
        sessionId: sessions.id,
      })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(eq(sessions.tokenHash, hashSessionToken(token)))
      .limit(1);
    const session = rows[0];
    if (!session) return null;
    if (session.expiresAt.getTime() <= Date.now()) {
      await this.database
        .delete(sessions)
        .where(eq(sessions.id, session.sessionId));
      return null;
    }

    return {
      id: session.id,
      email: session.email,
      displayName: session.displayName,
    };
  }

  private async createSession(userId: string): Promise<string> {
    const token = newSessionToken();
    await this.database.insert(sessions).values({
      id: crypto.randomUUID(),
      userId,
      tokenHash: hashSessionToken(token),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    });
    return token;
  }
}

function isUniqueViolation(error: unknown): boolean {
  const pending = [error];
  while (pending.length > 0) {
    const current = pending.pop();
    if (typeof current !== "object" || current === null) continue;
    if ("code" in current && current.code === "23505") return true;
    if ("cause" in current) pending.push(current.cause);
  }
  return false;
}

export type AuthUser = CurrentUser;
