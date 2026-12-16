import { RequestMethod } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { INestApplication } from "@nestjs/common";
import type { Server } from "node:http";
import type { Pool } from "pg";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  addDays,
  isoWeekday,
  type CreateHabitInput,
} from "@repo/evolin-shared";

import { AppModule } from "../src/app.module";
import { AuthService } from "../src/auth/auth.service";
import { DATABASE_POOL } from "../src/database/database.module";
import { env } from "../src/env/env";

let activeCookie = "";

describe("habits API", () => {
  let app: INestApplication;
  let server: Server;
  let pool: Pool;
  let cookie: string;

  beforeAll(async () => {
    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix("v1", {
      exclude: [{ path: "health", method: RequestMethod.GET }],
    });
    await app.init();
    server = app.getHttpServer() as Server;
    pool = app.get<Pool>(DATABASE_POOL);
  });

  beforeEach(async () => {
    await pool.query(
      "truncate table check_ins, habits, challenges, sessions, users cascade",
    );
    cookie = await signUp(server, `owner-${crypto.randomUUID()}@example.com`);
    activeCookie = cookie;
  });

  afterAll(async () => {
    await app.close();
  });

  it("seeds an opt-in dev account without overwriting it on restart", async () => {
    const previousDevAccount = env.devAccount;
    const email = "dev@evolin.test";
    const password = "test-dev-password";
    const auth = app.get(AuthService);
    try {
      env.devAccount = { email, password };
      await auth.onModuleInit();
      env.devAccount = { email, password: "changed-password" };
      await auth.onModuleInit();

      const signedIn = await request(server)
        .post("/v1/auth/sign-in")
        .send({ email, password })
        .expect(200);
      const devCookie = sessionCookie(signedIn);
      await request(server).get("/v1/me").set("Cookie", devCookie).expect(200);

      env.devAccount = null;
      await request(server)
        .post("/v1/auth/sign-in")
        .send({ email, password })
        .expect(401);
      await request(server).get("/v1/me").set("Cookie", devCookie).expect(401);
    } finally {
      env.devAccount = previousDevAccount;
    }
  });

  it("orders today's timed habits first and lets the owner clear the time", async () => {
    const untimed = await createHabit(server, "A habit without a time", "mind");
    const late = await createHabit(server, "Late", "health", {
      triggerTime: "18:30",
    });
    const early = await createHabit(server, "Early", "health", {
      triggerTime: "07:15",
    });
    for (const habitId of [untimed, late, early]) {
      await startHabit(server, habitId).expect(200);
    }

    const context = requestContext();
    const today = await request(server)
      .get("/v1/habits")
      .set("Cookie", cookie)
      .query(context)
      .expect(200);
    expect(today.body.habits).toMatchObject([
      { id: early, triggerTime: "07:15", scheduledToday: true },
      { id: late, triggerTime: "18:30", scheduledToday: true },
      { id: untimed, triggerTime: null, scheduledToday: true },
    ]);

    await request(server)
      .patch(`/v1/habits/${early}`)
      .set("Cookie", cookie)
      .send({ ...context, triggerTime: "25:00" })
      .expect(400);

    const cleared = await request(server)
      .patch(`/v1/habits/${early}`)
      .set("Cookie", cookie)
      .send({ ...context, triggerTime: null })
      .expect(200);
    expect(cleared.body.habit).toMatchObject({
      triggerTime: null,
      trigger: "After breakfast",
    });
  });

  it("blocks a third establishing habit in a full life area and allows another area", async () => {
    const first = await createHabit(server, "One");
    const second = await createHabit(server, "Two");
    const third = await createHabit(server, "Three");
    const elsewhere = await createHabit(server, "Elsewhere", "mind");

    await startHabit(server, first).expect(200);
    await startHabit(server, second).expect(200);

    const blocked = await startHabit(server, third).expect(409);
    expect(blocked.body.code).toBe("AREA_FULL");
    expect(blocked.body.message).toContain("Health is full");

    const detail = await request(server)
      .get(`/v1/habits/${third}`)
      .set("Cookie", cookie)
      .query(requestContext())
      .expect(200);
    expect(detail.body.habit.status).toBe("backlog");

    const started = await startHabit(server, elsewhere).expect(200);
    expect(started.body.habit.status).toBe("establishing");
    const health = started.body.lifeAreas.find(
      (lifeArea: { id: string }) => lifeArea.id === "health",
    );
    expect(health.slotsUsed).toBe(2);
  });

  it("stores a skip reason and rejects a skip without one", async () => {
    const habitId = await createHabit(server, "Walk");
    await startHabit(server, habitId).expect(200);
    const context = requestContext();

    const rejected = await request(server)
      .put(`/v1/habits/${habitId}/check-ins/${context.date}/0`)
      .set("Cookie", activeCookie)
      .send({ status: "skipped", timeZone: context.timeZone })
      .expect(400);
    expect(rejected.body.code).toBe("VALIDATION_ERROR");

    await request(server)
      .put(`/v1/habits/${habitId}/check-ins/${context.date}/0`)
      .set("Cookie", activeCookie)
      .send({
        status: "skipped",
        skipReason: "travel",
        timeZone: context.timeZone,
      })
      .expect(200);

    const detail = await request(server)
      .get(`/v1/habits/${habitId}`)
      .set("Cookie", activeCookie)
      .query(context)
      .expect(200);
    expect(detail.body.habit.todayCheckpoints[0]).toMatchObject({
      status: "skipped",
      skipReason: "travel",
    });
    expect(detail.body.checkIns).toHaveLength(1);
  });

  it("records checkpoints independently", async () => {
    const habitId = await createHabit(server, "Water", "health", {
      checkpointsPerDay: 3,
    });
    await startHabit(server, habitId).expect(200);
    const context = requestContext();

    await request(server)
      .put(`/v1/habits/${habitId}/check-ins/${context.date}/0`)
      .set("Cookie", activeCookie)
      .send({ status: "completed", timeZone: context.timeZone })
      .expect(200);
    await request(server)
      .put(`/v1/habits/${habitId}/check-ins/${context.date}/1`)
      .set("Cookie", activeCookie)
      .send({ status: "failed", timeZone: context.timeZone })
      .expect(200);

    const detail = await request(server)
      .get(`/v1/habits/${habitId}`)
      .set("Cookie", activeCookie)
      .query(context)
      .expect(200);
    expect(
      detail.body.habit.todayCheckpoints.map(
        (checkpoint: { status: string }) => checkpoint.status,
      ),
    ).toEqual(["completed", "failed", "open"]);

    const clear = () =>
      request(server)
        .put(`/v1/habits/${habitId}/check-ins/${context.date}/0`)
        .set("Cookie", activeCookie)
        .send({ status: "open", timeZone: context.timeZone });
    await clear().expect(200);
    const cleared = await clear().expect(200);
    expect(cleared.body.habit.todayCheckpoints).toMatchObject([
      { status: "open", note: null, skipReason: null },
      { status: "failed" },
      { status: "open" },
    ]);
    expect(cleared.body.habit.windowCounts).toEqual({
      completed: 0,
      failed: 1,
      skipped: 0,
    });
    const history = await request(server)
      .get(`/v1/habits/${habitId}`)
      .set("Cookie", activeCookie)
      .query(context)
      .expect(200);
    expect(history.body.checkIns).toMatchObject([
      { checkpointIndex: 1, status: "failed" },
    ]);
  });

  it("requires an explicit establishment review and keeps check-in history", async () => {
    const habitId = await createHabit(server, "Wake up");
    await startHabit(server, habitId).expect(200);
    const context = requestContext();
    const startedOn = addDays(context.date, -29);

    await pool.query(
      `update habits set establishing_started_at = $2 where id = $1`,
      [habitId, new Date(`${startedOn}T12:00:00.000Z`)],
    );
    for (let offset = 1; offset <= 8; offset += 1) {
      await pool.query(
        `insert into check_ins (
          id, habit_id, check_in_date, checkpoint_index, status, created_at, updated_at
        ) values ($1, $2, $3, 0, 'completed', now(), now())`,
        [crypto.randomUUID(), habitId, addDays(context.date, -offset)],
      );
    }
    await pool.query(
      `insert into check_ins (
        id, habit_id, check_in_date, checkpoint_index, status, created_at, updated_at
      ) values ($1, $2, $3, 0, 'failed', now(), now())`,
      [crypto.randomUUID(), habitId, addDays(context.date, -9)],
    );

    const stillEstablishing = await request(server)
      .get(`/v1/habits/${habitId}`)
      .set("Cookie", activeCookie)
      .query(context)
      .expect(200);
    expect(stillEstablishing.body.habit.status).toBe("establishing");
    expect(stillEstablishing.body.habit.completionRate).toBeCloseTo(8 / 9);

    const notEligible = await request(server)
      .post(`/v1/habits/${habitId}/establish`)
      .set("Cookie", activeCookie)
      .send(context)
      .expect(409);
    expect(notEligible.body.code).toBe("ESTABLISHMENT_NOT_ELIGIBLE");

    const eligible = await request(server)
      .put(`/v1/habits/${habitId}/check-ins/${context.date}/0`)
      .set("Cookie", activeCookie)
      .send({ status: "completed", timeZone: context.timeZone })
      .expect(200);
    expect(eligible.body.habit).toMatchObject({
      status: "establishing",
      establishmentEligible: true,
      scheduledToday: true,
      establishedAt: null,
    });

    const edited = await request(server)
      .patch(`/v1/habits/${habitId}`)
      .set("Cookie", activeCookie)
      .send({ ...context, trigger: "After my alarm", why: "Start calmly" })
      .expect(200);
    expect(edited.body.habit).toMatchObject({
      status: "establishing",
      establishmentEligible: true,
      establishingStartedAt: eligible.body.habit.establishingStartedAt,
    });

    const otherCookie = await signUp(server, "review-other@example.com");
    await request(server)
      .post(`/v1/habits/${habitId}/establish`)
      .set("Cookie", otherCookie)
      .send(context)
      .expect(404);

    const established = await request(server)
      .post(`/v1/habits/${habitId}/establish`)
      .set("Cookie", activeCookie)
      .send(context)
      .expect(200);
    expect(established.body.habit.status).toBe("established");
    expect(established.body.habit.establishmentEligible).toBe(false);
    expect(established.body.habit.establishedAt).toEqual(expect.any(String));
    const retried = await request(server)
      .post(`/v1/habits/${habitId}/establish`)
      .set("Cookie", activeCookie)
      .send(context)
      .expect(200);
    expect(retried.body.habit.establishedAt).toBe(
      established.body.habit.establishedAt,
    );
    const health = established.body.lifeAreas.find(
      (lifeArea: { id: string }) => lifeArea.id === "health",
    );
    expect(health.slotsUsed).toBe(0);

    const history = await request(server)
      .get(`/v1/habits/${habitId}`)
      .set("Cookie", activeCookie)
      .query(context)
      .expect(200);
    expect(history.body.checkIns).toHaveLength(10);
    expect(history.body.habit.scheduledToday).toBe(false);
  });

  it("keeps a streak across a skip and drops it on a failure", async () => {
    const habitId = await createHabit(server, "Read", "health", {
      weekdays: [1, 2, 3, 4, 5, 6, 7],
    });
    await startHabit(server, habitId).expect(200);
    const context = requestContext();
    await pool.query(
      `update habits set establishing_started_at = $2 where id = $1`,
      [habitId, new Date(`${addDays(context.date, -10)}T12:00:00.000Z`)],
    );
    for (let offset = 1; offset <= 6; offset += 1) {
      await pool.query(
        `insert into check_ins (
          id, habit_id, check_in_date, checkpoint_index, status, created_at, updated_at
        ) values ($1, $2, $3, 0, 'completed', now(), now())`,
        [crypto.randomUUID(), habitId, addDays(context.date, -offset)],
      );
    }

    const skipped = await request(server)
      .put(`/v1/habits/${habitId}/check-ins/${context.date}/0`)
      .set("Cookie", activeCookie)
      .send({
        status: "skipped",
        skipReason: "day_off",
        timeZone: context.timeZone,
      })
      .expect(200);
    expect(skipped.body.habit.streak).toBe(6);

    const failed = await request(server)
      .put(`/v1/habits/${habitId}/check-ins/${context.date}/0`)
      .set("Cookie", activeCookie)
      .send({ status: "failed", timeZone: context.timeZone })
      .expect(200);
    expect(failed.body.habit.streak).toBe(0);
  });

  it("publishes only opted-in data and copies the setup into a private backlog habit", async () => {
    const habitId = await createHabit(server, "Evening walk", "health", {
      why: "A private motivation",
      triggerTime: "18:30",
      checkpointLabels: ["Loop"],
    });
    const buyer = await signUp(server, "marketplace-reader@example.com");
    const context = requestContext();

    await startHabit(server, habitId).expect(200);
    await request(server)
      .put(`/v1/habits/${habitId}/check-ins/${context.date}/0`)
      .set("Cookie", cookie)
      .send({
        status: "skipped",
        skipReason: "travel",
        note: "A private note",
        timeZone: context.timeZone,
      })
      .expect(200);
    await request(server).get("/v1/marketplace").expect(401);
    await request(server)
      .get("/v1/marketplace")
      .set("Cookie", buyer)
      .expect(200, []);
    await request(server)
      .post(`/v1/habits/${habitId}/copy`)
      .set("Cookie", buyer)
      .send({ why: "My own reason" })
      .expect(404);

    const publicDefinition = {
      definitionVisibility: "public",
      progressVisibility: "private",
    };
    await request(server)
      .patch(`/v1/habits/${habitId}/visibility`)
      .set("Cookie", buyer)
      .send(publicDefinition)
      .expect(404);
    await request(server)
      .patch(`/v1/habits/${habitId}/visibility`)
      .set("Cookie", cookie)
      .send({ definitionVisibility: "private", progressVisibility: "public" })
      .expect(400);
    await request(server)
      .patch(`/v1/habits/${habitId}/visibility`)
      .set("Cookie", cookie)
      .send(publicDefinition)
      .expect(204);

    const publicSetup = {
      id: habitId,
      name: "Evening walk",
      lifeAreaId: "health",
      trigger: "After breakfast",
      triggerTime: "18:30",
      acceptanceCriteria: "Do the action once",
      checkpointsPerDay: 1,
      checkpointLabels: ["Loop"],
      weekdays: [isoWeekday(context.date, context.timeZone)],
      authorName: "Owner",
    };
    await request(server)
      .get("/v1/marketplace")
      .set("Cookie", buyer)
      .expect(200, [{ ...publicSetup, progress: null }]);
    await request(server)
      .get("/v1/marketplace")
      .set("Cookie", cookie)
      .expect(200, []);
    await request(server)
      .get(`/v1/habits/${habitId}`)
      .set("Cookie", buyer)
      .query(context)
      .expect(404);

    await request(server)
      .patch(`/v1/habits/${habitId}/visibility`)
      .set("Cookie", cookie)
      .send({ ...publicDefinition, progressVisibility: "public" })
      .expect(204);
    await request(server)
      .get("/v1/marketplace")
      .set("Cookie", buyer)
      .expect(200, [
        {
          ...publicSetup,
          progress: {
            counts: { completed: 0, failed: 0, skipped: 1 },
            completionRate: null,
          },
        },
      ]);

    await request(server)
      .post(`/v1/habits/${habitId}/copy`)
      .set("Cookie", buyer)
      .send({ why: " " })
      .expect(400);
    await request(server)
      .post(`/v1/habits/${habitId}/copy`)
      .set("Cookie", cookie)
      .send({ why: "My own reason" })
      .expect(409);

    const copy = await request(server)
      .post(`/v1/habits/${habitId}/copy`)
      .set("Cookie", buyer)
      .send({ why: " My own reason " })
      .expect(201);
    const copyId = copy.body.habit.id as string;
    expect(copyId).not.toBe(habitId);
    expect(copy.body.habit).toMatchObject({
      name: publicSetup.name,
      triggerTime: publicSetup.triggerTime,
      checkpointLabels: publicSetup.checkpointLabels,
      weekdays: publicSetup.weekdays,
      why: "My own reason",
      status: "backlog",
      definitionVisibility: "private",
      progressVisibility: "private",
      sourceHabitId: habitId,
    });
    const detail = await request(server)
      .get(`/v1/habits/${copyId}`)
      .set("Cookie", buyer)
      .query(context)
      .expect(200);
    expect(detail.body.checkIns).toEqual([]);

    await request(server)
      .patch(`/v1/habits/${habitId}/visibility`)
      .set("Cookie", cookie)
      .send({ definitionVisibility: "private", progressVisibility: "private" })
      .expect(204);
    await request(server)
      .get("/v1/marketplace")
      .set("Cookie", buyer)
      .expect(200, []);
    await request(server)
      .post(`/v1/habits/${habitId}/copy`)
      .set("Cookie", buyer)
      .send({ why: "My own reason" })
      .expect(404);
    await request(server)
      .delete(`/v1/habits/${habitId}`)
      .set("Cookie", cookie)
      .expect(204);
    const independent = await request(server)
      .get(`/v1/habits/${copyId}`)
      .set("Cookie", buyer)
      .query(context)
      .expect(200);
    expect(independent.body.habit.sourceHabitId).toBeNull();
  });

  it("keeps habits private to the signed-in user", async () => {
    const habitId = await createHabit(server, "Secret");
    const otherCookie = await signUp(
      server,
      `other-${crypto.randomUUID()}@example.com`,
    );

    const hidden = await request(server)
      .get(`/v1/habits/${habitId}`)
      .set("Cookie", otherCookie)
      .query(requestContext())
      .expect(404);
    expect(hidden.body.code).toBe("HABIT_NOT_FOUND");

    const otherList = await request(server)
      .get("/v1/habits")
      .set("Cookie", otherCookie)
      .query(requestContext())
      .expect(200);
    expect(otherList.body.habits).toHaveLength(0);

    await request(server)
      .post(`/v1/habits/${habitId}/start`)
      .set("Cookie", otherCookie)
      .send(requestContext())
      .expect(404);

    const ownerList = await request(server)
      .get("/v1/habits")
      .set("Cookie", cookie)
      .query(requestContext())
      .expect(200);
    expect(ownerList.body.habits).toHaveLength(1);
  });

  it("counts establishing slots per user", async () => {
    const first = await createHabit(server, "One");
    const second = await createHabit(server, "Two");
    await startHabit(server, first).expect(200);
    await startHabit(server, second).expect(200);

    const otherCookie = await signUp(
      server,
      `slots-${crypto.randomUUID()}@example.com`,
    );
    activeCookie = otherCookie;
    const theirs = await createHabit(server, "Theirs");
    const started = await startHabit(server, theirs).expect(200);
    const health = started.body.lifeAreas.find(
      (lifeArea: { id: string }) => lifeArea.id === "health",
    );
    expect(health.slotsUsed).toBe(1);
  });

  it("shares only challenge setup publicly and retains personal history on leave", async () => {
    const habitId = await createHabit(server, "Evening walk", "health", {
      triggerTime: "18:30",
      why: "Private motivation",
    });
    const participant = await signUp(server, "participant@example.com");
    const context = requestContext();
    await startHabit(server, habitId).expect(200);
    await request(server)
      .put(`/v1/habits/${habitId}/check-ins/${context.date}/0`)
      .set("Cookie", cookie)
      .send({
        status: "skipped",
        skipReason: "travel",
        note: "Private note",
        timeZone: context.timeZone,
      })
      .expect(200);

    await request(server).get("/v1/challenges").expect(401);
    await request(server)
      .post("/v1/challenges")
      .set("Cookie", participant)
      .send({ habitId })
      .expect(404);
    const created = await request(server)
      .post("/v1/challenges")
      .set("Cookie", cookie)
      .send({ habitId })
      .expect(201);
    const challengePath = `/v1/challenges/${created.body.id}`;
    const publicSummary = {
      id: created.body.id,
      name: "Evening walk",
      lifeAreaId: "health",
      trigger: "After breakfast",
      triggerTime: "18:30",
      acceptanceCriteria: "Do the action once",
      checkpointsPerDay: 1,
      checkpointLabels: null,
      weekdays: [isoWeekday(context.date, context.timeZone)],
      authorName: "Owner",
      memberCount: 1,
      myHabitId: null,
    };
    await request(server).get(challengePath).expect(401);
    await request(server)
      .get("/v1/challenges")
      .set("Cookie", participant)
      .expect(200, [publicSummary]);
    await request(server)
      .get(challengePath)
      .set("Cookie", participant)
      .expect(200, { ...publicSummary, members: null });
    await request(server)
      .post(`${challengePath}/join`)
      .set("Cookie", participant)
      .send({ why: " " })
      .expect(400);

    const joined = await request(server)
      .post(`${challengePath}/join`)
      .set("Cookie", participant)
      .send({ why: " My own reason " })
      .expect(201);
    const personalHabitId = joined.body.habitId as string;
    expect(personalHabitId).not.toBe(habitId);
    const personalHabit = await request(server)
      .get(`/v1/habits/${personalHabitId}`)
      .set("Cookie", participant)
      .query(context)
      .expect(200);
    expect(personalHabit.body.habit).toMatchObject({
      name: publicSummary.name,
      triggerTime: publicSummary.triggerTime,
      weekdays: publicSummary.weekdays,
      challengeId: created.body.id,
      why: "My own reason",
      status: "backlog",
      definitionVisibility: "private",
      progressVisibility: "private",
    });
    expect(personalHabit.body.checkIns).toEqual([]);
    const memberView = await request(server)
      .get(challengePath)
      .set("Cookie", participant)
      .expect(200);
    expect(memberView.body).toEqual({
      ...publicSummary,
      memberCount: 2,
      myHabitId: personalHabitId,
      members: expect.arrayContaining([
        {
          displayName: "Owner",
          isMe: false,
          counts: { completed: 0, failed: 0, skipped: 1 },
          completionRate: null,
        },
        {
          displayName: "Owner",
          isMe: true,
          counts: { completed: 0, failed: 0, skipped: 0 },
          completionRate: null,
        },
      ]),
    });
    expect(memberView.body.members).toHaveLength(2);
    await request(server)
      .delete(`/v1/habits/${habitId}`)
      .set("Cookie", cookie)
      .expect(409);
    await request(server)
      .delete(`${challengePath}/membership`)
      .set("Cookie", cookie)
      .expect(204);
    await request(server)
      .get(challengePath)
      .set("Cookie", cookie)
      .expect(200, { ...publicSummary, members: null });
    const remainingView = await request(server)
      .get(challengePath)
      .set("Cookie", participant)
      .expect(200);
    expect(remainingView.body.members).toEqual([
      {
        displayName: "Owner",
        isMe: true,
        counts: { completed: 0, failed: 0, skipped: 0 },
        completionRate: null,
      },
    ]);
    const retained = await request(server)
      .get(`/v1/habits/${habitId}`)
      .set("Cookie", cookie)
      .query(context)
      .expect(200);
    expect(retained.body.habit).toMatchObject({
      challengeId: null,
      status: "establishing",
    });
    expect(retained.body.checkIns).toMatchObject([
      { status: "skipped", note: "Private note" },
    ]);
    await request(server)
      .delete(`${challengePath}/membership`)
      .set("Cookie", participant)
      .expect(204);
    await request(server)
      .get(challengePath)
      .set("Cookie", participant)
      .expect(404);
  });

  it("serializes concurrent claims on the fifth challenge slot and makes join retries idempotent", async () => {
    const habitId = await createHabit(server, "Evening walk");
    const created = await request(server)
      .post("/v1/challenges")
      .set("Cookie", cookie)
      .send({ habitId })
      .expect(201);
    const challengePath = `/v1/challenges/${created.body.id}`;
    const join = (session: string) =>
      request(server)
        .post(`${challengePath}/join`)
        .set("Cookie", session)
        .send({ why: "My own reason" });
    const participants = await Promise.all(
      Array.from({ length: 5 }, (_, index) =>
        signUp(server, `member-${index}@example.com`),
      ),
    );
    for (const participant of participants.slice(0, 3)) {
      await join(participant).expect(201);
    }

    const contenders = participants.slice(3);
    const results = await Promise.all(contenders.map(join));
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    const winnerIndex = results.findIndex((result) => result.status === 201);
    const loserIndex = 1 - winnerIndex;
    expect(results[loserIndex].body.code).toBe("CHALLENGE_FULL");
    await join(contenders[winnerIndex]).expect(201, results[winnerIndex].body);
    await request(server)
      .get("/v1/challenges")
      .set("Cookie", contenders[loserIndex])
      .expect(200, []);
    await request(server)
      .get("/v1/challenges")
      .set("Cookie", cookie)
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject([{ memberCount: 5, myHabitId: habitId }]),
      );
  });

  it("requires a session and signs an existing user back in", async () => {
    await request(server).get("/v1/me").expect(401);
    await request(server).get("/v1/habits").query(requestContext()).expect(401);

    const email = `return-${crypto.randomUUID()}@example.com`;
    const password = "correct-horse";
    const signedUp = await request(server)
      .post("/v1/auth/sign-up")
      .send({ email, password, displayName: "Return" })
      .expect(201);
    const signedUpCookie = sessionCookie(signedUp);
    expect(signedUp.body.displayName).toBe("Return");

    await request(server)
      .post("/v1/auth/sign-out")
      .set("Cookie", signedUpCookie)
      .expect(204);
    await request(server)
      .get("/v1/me")
      .set("Cookie", signedUpCookie)
      .expect(401);

    const signedIn = await request(server)
      .post("/v1/auth/sign-in")
      .send({ email, password })
      .expect(200);
    expect(signedIn.body.email).toBe(email);

    const rejected = await request(server)
      .post("/v1/auth/sign-in")
      .send({ email, password: "wrong-password" })
      .expect(401);
    expect(rejected.body.code).toBe("INVALID_CREDENTIALS");
  });
});

async function createHabit(
  server: Server,
  name: string,
  lifeAreaId: CreateHabitInput["lifeAreaId"] = "health",
  overrides: Partial<CreateHabitInput> = {},
): Promise<string> {
  const context = requestContext();
  const response = await request(server)
    .post("/v1/habits")
    .set("Cookie", activeCookie)
    .send({
      lifeAreaId,
      name,
      why: "It matters",
      trigger: "After breakfast",
      acceptanceCriteria: "Do the action once",
      checkpointsPerDay: 1,
      checkpointLabels: null,
      weekdays: [isoWeekday(context.date, context.timeZone)],
      ...overrides,
    })
    .expect(201);

  return response.body.habit.id as string;
}

function startHabit(server: Server, habitId: string) {
  return request(server)
    .post(`/v1/habits/${habitId}/start`)
    .set("Cookie", activeCookie)
    .send(requestContext());
}

async function signUp(server: Server, email: string): Promise<string> {
  const response = await request(server)
    .post("/v1/auth/sign-up")
    .send({
      email,
      password: "password-ok",
      displayName: "Owner",
    })
    .expect(201);
  return sessionCookie(response);
}

function sessionCookie(response: request.Response): string {
  const header = response.headers["set-cookie"];
  const value = Array.isArray(header) ? header[0] : header;
  const cookie = value?.split(";")[0];
  if (!cookie) throw new Error("Sign-up did not set a session cookie");
  return cookie;
}

function requestContext() {
  const now = new Date();
  return {
    timeZone: "UTC",
    date: now.toISOString().slice(0, 10),
  };
}
