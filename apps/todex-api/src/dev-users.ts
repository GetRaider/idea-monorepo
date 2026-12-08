import { Logger } from "@nestjs/common";

import { auth } from "./auth";
import { env } from "./env/env";

/**
 * Creates email/password users for TODEX_ALLOWED_EMAILS when TODEX_DEV_LOGIN=true.
 * Idempotent: existing users are left untouched. Each user gets a workspace
 * through the user.create database hook.
 */
export async function seedDevUsers(): Promise<void> {
  if (!env.auth.devLogin || env.nodeEnv === "production") return;
  const ctx = await auth.$context;
  for (const email of env.auth.allowedEmails) {
    const existing = await ctx.internalAdapter.findUserByEmail(email);
    if (existing) continue;
    const user = await ctx.internalAdapter.createUser({
      email,
      name: email.split("@")[0] ?? email,
      emailVerified: true,
    });
    await ctx.internalAdapter.linkAccount({
      userId: user.id,
      providerId: "credential",
      accountId: user.id,
      password: await ctx.password.hash(env.auth.devPassword),
    });
    new Logger("DevUsers").log(`Created local test user ${email}`);
  }
}
