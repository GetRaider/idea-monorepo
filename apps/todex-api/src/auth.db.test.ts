import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { migrateTestDatabase } from "../test/migrate-test-database";
import { accounts, users } from "./db/auth-schema";
import { ensureOwnerWorkspace } from "./db/ensure-workspace";
import { workspaces } from "./db/schema";

const databaseUrl = process.env.TODEX_TEST_DATABASE_URL;
const PASSWORD = "correct-horse-battery";

describe.skipIf(!databaseUrl)("account (database)", () => {
  let pool: Pool;
  let database: NodePgDatabase;

  beforeAll(async () => {
    process.env.DATABASE_URL = databaseUrl;
    pool = new Pool({ connectionString: databaseUrl });
    database = drizzle(pool);
    await migrateTestDatabase(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("changes the photo and deletes the account with its workspace", async () => {
    const { auth } = await import("./auth.js");
    const { env } = await import("./env/env.js");
    const email = `delete-${randomUUID()}@example.com`;
    env.auth.allowedEmails.add(email);
    const userId = randomUUID();
    const now = new Date();
    await database.insert(users).values({
      id: userId,
      name: "Leaving",
      email,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    });
    const context = await auth.$context;
    await database.insert(accounts).values({
      id: randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: await context.password.hash(PASSWORD),
      createdAt: now,
      updatedAt: now,
    });
    const member = await ensureOwnerWorkspace(database, userId, "Leaving");
    const call = (path: string, body: object, cookie = "") =>
      auth.handler(
        new Request(`${env.api.baseUrl}/api/auth${path}`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: env.web.baseUrl,
            cookie,
          },
          body: JSON.stringify(body),
        }),
      );
    const signedIn = await call("/sign-in/email", {
      email,
      password: PASSWORD,
    });
    expect(signedIn.status).toBe(200);
    const cookie = signedIn.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");

    const image = "data:image/webp;base64,UklGRg==";
    expect((await call("/update-user", { image }, cookie)).status).toBe(200);
    const tooLarge = `data:image/webp;base64,${"A".repeat(100_000)}`;
    expect(
      (await call("/update-user", { image: tooLarge }, cookie)).status,
    ).toBe(400);
    const [saved] = await database
      .select({ image: users.image })
      .from(users)
      .where(eq(users.id, userId));
    expect(saved?.image).toBe(image);

    expect((await call("/delete-user", {}, cookie)).status).toBe(200);
    expect(await database.$count(users, eq(users.id, userId))).toBe(0);
    expect(
      await database.$count(
        workspaces,
        eq(workspaces.id, member?.workspaceId ?? ""),
      ),
    ).toBe(0);
  });
});
