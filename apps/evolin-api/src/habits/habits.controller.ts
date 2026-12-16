import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";

import {
  copyHabitSchema,
  createHabitSchema,
  isoDateSchema,
  putCheckInSchema,
  requestContextSchema,
  startEstablishingSchema,
  updateHabitSchema,
  updateHabitVisibilitySchema,
  type CopyHabitInput,
  type CreateHabitInput,
  type PutCheckInInput,
  type RequestContext,
  type UpdateHabitInput,
  type UpdateHabitVisibilityInput,
} from "@repo/evolin-shared";

import { CurrentUser } from "../auth/current-user";
import type { AuthUser } from "../auth/auth.service";
import { ApiError } from "../http/api-error";
import { ZodPipe } from "../http/zod.pipe";
import { HabitsService } from "./habits.service";

@Controller("habits")
export class HabitsController {
  constructor(
    @Inject(HabitsService) private readonly habitsService: HabitsService,
  ) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodPipe(requestContextSchema)) query: RequestContext,
  ) {
    return this.habitsService.list(user.id, query);
  }

  @Post()
  @HttpCode(201)
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(createHabitSchema)) body: CreateHabitInput,
  ) {
    return this.habitsService.create(user.id, body);
  }

  @Get("week")
  week(
    @CurrentUser() user: AuthUser,
    @Query(new ZodPipe(requestContextSchema)) query: RequestContext,
  ) {
    return this.habitsService.week(user.id, query);
  }

  @Get(":id")
  detail(
    @CurrentUser() user: AuthUser,
    @Param("id") habitId: string,
    @Query(new ZodPipe(requestContextSchema)) query: RequestContext,
  ) {
    return this.habitsService.detail(user.id, habitId, query);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: AuthUser,
    @Param("id") habitId: string,
    @Body(new ZodPipe(updateHabitSchema)) body: UpdateHabitInput,
  ) {
    return this.habitsService.update(user.id, habitId, body);
  }

  @Patch(":id/visibility")
  @HttpCode(204)
  updateVisibility(
    @CurrentUser() user: AuthUser,
    @Param("id") habitId: string,
    @Body(new ZodPipe(updateHabitVisibilitySchema))
    body: UpdateHabitVisibilityInput,
  ) {
    return this.habitsService.updateVisibility(user.id, habitId, body);
  }

  @Post(":id/copy")
  copy(
    @CurrentUser() user: AuthUser,
    @Param("id") habitId: string,
    @Body(new ZodPipe(copyHabitSchema)) body: CopyHabitInput,
  ) {
    return this.habitsService.copy(user.id, habitId, body.why);
  }

  @Delete(":id")
  @HttpCode(204)
  async delete(
    @CurrentUser() user: AuthUser,
    @Param("id") habitId: string,
  ): Promise<void> {
    await this.habitsService.delete(user.id, habitId);
  }

  @Post(":id/start")
  @HttpCode(200)
  start(
    @CurrentUser() user: AuthUser,
    @Param("id") habitId: string,
    @Body(new ZodPipe(startEstablishingSchema)) body: RequestContext,
  ) {
    return this.habitsService.startEstablishing(user.id, habitId, body);
  }

  @Post(":id/establish")
  @HttpCode(200)
  establish(
    @CurrentUser() user: AuthUser,
    @Param("id") habitId: string,
    @Body(new ZodPipe(requestContextSchema)) body: RequestContext,
  ) {
    return this.habitsService.establish(user.id, habitId, body);
  }

  @Put(":id/check-ins/:date/:checkpointIndex")
  putCheckIn(
    @CurrentUser() user: AuthUser,
    @Param("id") habitId: string,
    @Param("date") date: string,
    @Param("checkpointIndex") checkpointIndex: string,
    @Body(new ZodPipe(putCheckInSchema)) body: PutCheckInInput,
  ) {
    isoDateSchema.parse(date);
    const parsedIndex = Number(checkpointIndex);
    if (!Number.isInteger(parsedIndex) || parsedIndex < 0) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        "Checkpoint index must be a whole number.",
      );
    }

    return this.habitsService.putCheckIn(
      user.id,
      habitId,
      date,
      parsedIndex,
      body,
    );
  }
}
