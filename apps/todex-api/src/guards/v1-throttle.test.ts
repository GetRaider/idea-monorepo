import {
  Controller,
  Get,
  RequestMethod,
  type INestApplication,
} from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import { Throttle, ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import type { NextFunction, Request, Response } from "express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  AGENT_ROUTE_THROTTLE,
  skipOutsideV1,
  v1RequestTracker,
  V1_REQUESTS_PER_MINUTE,
  V1_WINDOW_MS,
} from "./v1-throttle";

describe("v1 throttle", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [{ ttl: V1_WINDOW_MS, limit: V1_REQUESTS_PER_MINUTE }],
          getTracker: v1RequestTracker,
          skipIf: skipOutsideV1,
        }),
      ],
      controllers: [ProbeController, AgentProbeController, OpenController],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("v1", {
      exclude: [{ path: "open", method: RequestMethod.GET }],
    });
    app.use((req: Request, _res: Response, next: NextFunction) => {
      const userId = req.header("x-user-id");
      if (userId) {
        (req as Request & { session?: { user?: { id?: string } } }).session = {
          user: { id: userId },
        };
      }
      next();
    });
    await app.listen(0, "127.0.0.1");
  });

  afterAll(async () => {
    await app.close();
  });

  it("returns 429 on the 301st request and does not count another user", async () => {
    for (let attempt = 0; attempt < V1_REQUESTS_PER_MINUTE; attempt += 1) {
      expect(await status("/v1/probe", "user-a")).toBe(200);
    }
    expect(await status("/v1/probe", "user-a")).toBe(429);
    expect(await status("/v1/probe", "user-b")).toBe(200);
    expect(await status("/v1/probe")).toBe(200);
  });

  it("limits agent routes to 20 per minute", async () => {
    const limit = AGENT_ROUTE_THROTTLE.default.limit;
    for (let attempt = 0; attempt < limit; attempt += 1) {
      expect(await status("/v1/agent/jobs", "user-a")).toBe(200);
    }
    expect(await status("/v1/agent/jobs", "user-a")).toBe(429);
    expect(await status("/v1/agent/jobs", "user-b")).toBe(200);
  });

  it("does not limit routes outside /v1", async () => {
    expect(await status("/open", "user-a")).toBe(200);
  });

  async function status(path: string, userId?: string): Promise<number> {
    const address = app.getHttpServer().address();
    if (!address || typeof address === "string") {
      throw new Error("throttle test server has no port");
    }
    const headers = userId ? { "x-user-id": userId } : undefined;
    const response = await fetch(`http://127.0.0.1:${address.port}${path}`, {
      headers,
    });
    return response.status;
  }
});

@Controller("probe")
class ProbeController {
  @Get()
  get() {
    return { ok: true };
  }
}

@Controller("agent/jobs")
@Throttle(AGENT_ROUTE_THROTTLE)
class AgentProbeController {
  @Get()
  get() {
    return { ok: true };
  }
}

@Controller("open")
class OpenController {
  @Get()
  get() {
    return { ok: true };
  }
}
