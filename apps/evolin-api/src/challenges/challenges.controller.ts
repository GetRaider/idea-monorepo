import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
} from "@nestjs/common";
import type { z } from "zod";

import {
  createChallengeSchema,
  joinChallengeSchema,
} from "@repo/evolin-shared";

import type { AuthUser } from "../auth/auth.service";
import { CurrentUser } from "../auth/current-user";
import { ZodPipe } from "../http/zod.pipe";
import { ChallengesService } from "./challenges.service";

@Controller("challenges")
export class ChallengesController {
  constructor(
    @Inject(ChallengesService) private readonly challenges: ChallengesService,
  ) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.challenges.list(user.id);
  }

  @Get(":id")
  detail(@CurrentUser() user: AuthUser, @Param("id") challengeId: string) {
    return this.challenges.detail(user.id, challengeId);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(createChallengeSchema))
    body: z.infer<typeof createChallengeSchema>,
  ) {
    return this.challenges.create(user.id, body.habitId);
  }

  @Post(":id/join")
  join(
    @CurrentUser() user: AuthUser,
    @Param("id") challengeId: string,
    @Body(new ZodPipe(joinChallengeSchema))
    body: z.infer<typeof joinChallengeSchema>,
  ) {
    return this.challenges.join(user.id, challengeId, body.why);
  }

  @Delete(":id/membership")
  @HttpCode(204)
  leave(@CurrentUser() user: AuthUser, @Param("id") challengeId: string) {
    return this.challenges.leave(user.id, challengeId);
  }
}
