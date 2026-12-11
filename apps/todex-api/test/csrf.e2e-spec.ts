import { randomUUID } from "crypto";
import type { Server } from "node:http";
import {
  Body,
  Controller,
  Post,
  Req,
  RequestMethod,
  UnauthorizedException,
  type INestApplication,
} from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
  CreateCalendarEventBodySchema,
  type CreateCalendarEventBody,
} from "@repo/api/todex";
import { eq } from "drizzle-orm";
import type { Request } from "express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

import { auth } from "../src/auth";
import { users } from "../src/db/auth-schema";
import { db, pool } from "../src/db/client";
import { ensureOwnerWorkspace } from "../src/db/ensure-workspace";
import { calendarEvents, workspaces } from "../src/db/schema";
import { env } from "../src/env/env";
import { crossSiteGuard } from "../src/guards/cross-site-guard";
import { zodPipe } from "../src/pipes/zod-validation.pipe";
import { CalendarEventsService } from "../src/modules/calendar/calendar-events.service";
import { GoogleCalendarService } from "../src/modules/calendar/google-calendar.service";
import { todexAuthModule } from "../src/modules/app.module";
import { RelationsService } from "../src/modules/relations/relations.service";

const webOrigin = new URL(env.web.baseUrl).origin;
const email = `csrf-${randomUUID()}@example.com`;
const password = "csrf-test-password";
const eventBody = {
  title: "x",
  start: "2026-12-10T10:00:00.000Z",
  end: "2026-12-10T11:00:00.000Z",
  timeZone: "Europe/Warsaw",
};

describe("cross-site writes (e2e)", () => {
  let app: INestApplication;
  let cookie = "";
  let userId = "";

  beforeAll(async () => {
    env.auth.allowedEmails.add(email);
    const context = await auth.$context;
    const user = await context.internalAdapter.createUser({
      email,
      name: "Csrf",
      emailVerified: true,
    });
    userId = user.id;
    await context.internalAdapter.linkAccount({
      userId,
      providerId: "credential",
      accountId: userId,
      password: await context.password.hash(password),
    });
    const member = await ensureOwnerWorkspace(db, userId, "Csrf");
    if (!member) throw new Error("workspace seed failed");
    workspaceId = member.workspaceId;
    const signedIn = await auth.api.signInEmail({
      body: { email, password },
      headers: new Headers({ origin: webOrigin }),
      returnHeaders: true,
    });
    const signInHeaders: unknown = signedIn.headers;
    if (!(signInHeaders instanceof Headers)) {
      throw new Error("sign-in did not return headers");
    }
    cookie = sessionCookie(signInHeaders);
    events = new CalendarEventsService(
      db,
      new GoogleCalendarService(db),
      new RelationsService(db),
    );

    const moduleRef = await Test.createTestingModule({
      imports: [todexAuthModule],
      controllers: [CsrfEventsController],
    }).compile();
    app = moduleRef.createNestApplication({ bodyParser: false });
    app.enableCors({ origin: env.web.baseUrl, credentials: true });
    app.use(crossSiteGuard(webOrigin));
    app.setGlobalPrefix("v1", {
      exclude: [
        { path: "health", method: RequestMethod.GET },
        { path: "api/auth/{*path}", method: RequestMethod.ALL },
      ],
    });
    await app.init();
  }, 120_000);

  afterAll(async () => {
    env.auth.allowedEmails.delete(email);
    await app?.close();
    if (workspaceId) {
      await db.delete(workspaces).where(eq(workspaces.id, workspaceId));
    }
    if (userId) await db.delete(users).where(eq(users.id, userId));
    await pool.end();
  });

  it("rejects a signed-in form post from another site and creates nothing", async () => {
    const before = await eventCount();
    const response = await request(app.getHttpServer() as Server)
      .post("/v1/calendar/events")
      .set("Cookie", cookie)
      .set("Origin", "https://evil.example")
      .set("Content-Type", "application/x-www-form-urlencoded")
      .send(
        "title=x&start=2026-12-10T10:00:00.000Z&end=2026-12-10T11:00:00.000Z&timeZone=Europe/Warsaw",
      );
    expect(response.status).toBe(403);
    expect(await eventCount()).toBe(before);
  });

  it("does not accept a form body on /v1", async () => {
    const before = await eventCount();
    const response = await request(app.getHttpServer() as Server)
      .post("/v1/calendar/events")
      .set("Cookie", cookie)
      .set("Content-Type", "application/x-www-form-urlencoded")
      .send(
        "title=x&start=2026-12-10T10:00:00.000Z&end=2026-12-10T11:00:00.000Z&timeZone=Europe/Warsaw",
      );
    expect(response.status).toBe(400);
    expect(await eventCount()).toBe(before);
  });

  it("creates an event from JSON sent by the web app", async () => {
    const response = await request(app.getHttpServer() as Server)
      .post("/v1/calendar/events")
      .set("Cookie", cookie)
      .set("Origin", webOrigin)
      .set("Content-Type", "application/json")
      .send(eventBody);
    expect(response.status).toBe(201);
    expect(response.body.title).toBe("x");
    const rows = await db
      .select({ id: calendarEvents.id })
      .from(calendarEvents)
      .where(eq(calendarEvents.workspaceId, workspaceId));
    expect(rows.some((row) => row.id === response.body.id)).toBe(true);
  });

  it("lets a form-encoded token request reach Better Auth", async () => {
    const response = await request(app.getHttpServer() as Server)
      .post("/api/auth/oauth2/token")
      .set("Origin", "https://evil.example")
      .set("Content-Type", "application/x-www-form-urlencoded")
      .send(
        "grant_type=authorization_code&code=not-a-code&redirect_uri=http://127.0.0.1/callback&client_id=missing-client",
      );
    expect(response.body.message).not.toBe("Cross-site request rejected");
    expect(response.body).toEqual(
      expect.objectContaining({
        error: expect.any(String),
        error_description: expect.stringContaining("client"),
      }),
    );
  });

  async function eventCount() {
    const rows = await db
      .select({ id: calendarEvents.id })
      .from(calendarEvents)
      .where(eq(calendarEvents.workspaceId, workspaceId));
    return rows.length;
  }
});

// Vitest strips Nest constructor metadata, so this route calls the real service directly.
@Controller("calendar/events")
class CsrfEventsController {
  @Post()
  create(
    @Req() request: Request & { session?: { user?: { id?: string } } },
    @Body(zodPipe(CreateCalendarEventBodySchema)) body: CreateCalendarEventBody,
  ) {
    const userId = request.session?.user?.id;
    if (!userId) throw new UnauthorizedException("Not authenticated");
    return events.create(workspaceId, userId, body);
  }
}

let events: CalendarEventsService;
let workspaceId = "";

function sessionCookie(headers: Headers): string {
  const pairs = headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0]?.trim())
    .filter((pair): pair is string => Boolean(pair));
  if (pairs.length === 0) throw new Error("sign-in did not set a session cookie");
  return pairs.join("; ");
}
