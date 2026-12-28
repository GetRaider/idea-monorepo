import { Logger } from "@nestjs/common";

import { auth } from "./auth";
import { env } from "./env/env";
import { isTestEmail } from "./helpers/test-email.helper";

/**
 * Creates email/password users for the test addresses in TODEX_ALLOWED_EMAILS
 * when TODEX_DEV_LOGIN=true. A real address never gets the shared password.
 * Idempotent: existing users are left untouched. Each user gets a workspace
 * through the user.create database hook.
 */
export async function seedDevUsers(): Promise<void> {
  if (!env.auth.devLogin || env.nodeEnv === "production") return;
  const logger = new Logger("DevUsers");
  const ctx = await auth.$context;
  for (const email of env.auth.allowedEmails) {
    if (!isTestEmail(email)) {
      logger.warn(`No test password for ${email}: sign in with Google`);
      continue;
    }
    const existing = await ctx.internalAdapter.findUserByEmail(email);
    if (existing) continue;
    const user = await ctx.internalAdapter.createUser(
      {
        email,
        name: email.split("@")[0] ?? email,
        emailVerified: true,
      },
      { method: "email-password" },
    );
    await ctx.internalAdapter.linkAccount({
      userId: user.id,
      providerId: "credential",
      accountId: user.id,
      password: await ctx.password.hash(env.auth.devPassword),
    });
    logger.log(`Created local test user ${email}`);
  }
}
