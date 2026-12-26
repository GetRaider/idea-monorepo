import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  CreateSeriesBodySchema,
  CreateSeriesExceptionBodySchema,
  CreateTaskBodySchema,
  CreateTaskReferenceBodySchema,
  DeleteTaskBodySchema,
  ListTasksQuerySchema,
  MoveTaskBodySchema,
  StopSeriesBodySchema,
  UpdateSeriesBodySchema,
  UpdateTaskBodySchema,
} from "@repo/api/todex";
import type {
  CreateSeriesBody,
  CreateSeriesExceptionBody,
  CreateTaskBody,
  CreateTaskReferenceBody,
  DeleteTaskBody,
  ListTasksQuery,
  MoveTaskBody,
  StopSeriesBody,
  UpdateSeriesBody,
  UpdateTaskBody,
} from "@repo/api/todex";

import {
  WorkspaceGuard,
  type WorkspaceRequest,
} from "../../guards/workspace.guard";
import { zodPipe } from "../../pipes/zod-validation.pipe";
import { GoogleCalendarService } from "../calendar/google-calendar.service";
import { RecurrenceService } from "./recurrence.service";
import { TaskActivityService } from "./task-activity.service";
import { TasksService } from "./tasks.service";

@Controller("tasks")
@UseGuards(WorkspaceGuard)
export class TasksController {
  constructor(
    private readonly tasksService: TasksService,
    private readonly recurrence: RecurrenceService,
    private readonly googleCalendar: GoogleCalendarService,
    private readonly activityService: TaskActivityService,
  ) {}

  @Get()
  async list(
    @Req() request: WorkspaceRequest,
    @Query(zodPipe(ListTasksQuerySchema)) query: ListTasksQuery,
  ) {
    if (query.scheduleFrom && query.scheduleTo) {
      return this.tasksService.listByScheduleRange(
        request.workspaceId,
        new Date(query.scheduleFrom),
        new Date(query.scheduleTo),
      );
    }
    return this.tasksService.list(request.workspaceId, query);
  }

  @Post()
  async create(
    @Req() request: WorkspaceRequest,
    @Body(zodPipe(CreateTaskBodySchema)) body: CreateTaskBody,
  ) {
    const task = await this.tasksService.create(
      request.workspaceId,
      body,
      request.userId,
    );
    this.mirrorToGoogle(request, [task.id]);
    return task;
  }

  @Post(":id/move")
  async move(
    @Req() request: WorkspaceRequest,
    @Param("id") taskId: string,
    @Body(zodPipe(MoveTaskBodySchema)) body: MoveTaskBody,
  ) {
    return this.withMirrors(request, taskId, () =>
      this.tasksService.move(request.workspaceId, taskId, body),
    );
  }

  @Post(":id/series")
  async createSeries(
    @Req() request: WorkspaceRequest,
    @Param("id") taskId: string,
    @Body(zodPipe(CreateSeriesBodySchema)) body: CreateSeriesBody,
  ) {
    const seriesId = await this.recurrence.createSeries(
      request.workspaceId,
      taskId,
      new Date(body.anchor),
    );
    this.mirrorToGoogle(request, [taskId]);
    return { seriesId };
  }

  @Patch(":id/series")
  async updateSeries(
    @Req() request: WorkspaceRequest,
    @Param("id") taskId: string,
    @Body(zodPipe(UpdateSeriesBodySchema)) body: UpdateSeriesBody,
  ) {
    await this.withMirrors(request, taskId, () =>
      this.recurrence.updateSeries(request.workspaceId, taskId, body),
    );
    return this.tasksService.get(request.workspaceId, taskId);
  }

  @Get(":id/activity")
  async activity(
    @Req() request: WorkspaceRequest,
    @Param("id") taskId: string,
  ) {
    return this.activityService.list(request.workspaceId, taskId);
  }

  @Get(":id/references")
  async references(
    @Req() request: WorkspaceRequest,
    @Param("id") taskId: string,
  ) {
    return this.tasksService.listReferences(
      request.workspaceId,
      taskId,
      request.userId,
    );
  }

  @Post(":id/references")
  async addReference(
    @Req() request: WorkspaceRequest,
    @Param("id") taskId: string,
    @Body(zodPipe(CreateTaskReferenceBodySchema)) body: CreateTaskReferenceBody,
  ) {
    return this.tasksService.addReference(
      request.workspaceId,
      taskId,
      request.userId,
      body,
    );
  }

  @Delete(":id/references/:referenceId")
  async removeReference(
    @Req() request: WorkspaceRequest,
    @Param("id") taskId: string,
    @Param("referenceId") referenceId: string,
  ) {
    await this.tasksService.removeReference(
      request.workspaceId,
      taskId,
      referenceId,
    );
    return { ok: true };
  }

  @Post(":id/lifecycle/:transitionId/abort")
  async abort(
    @Req() request: WorkspaceRequest,
    @Param("id") taskId: string,
    @Param("transitionId") transitionId: string,
  ) {
    await this.tasksService.abortLifecycle(
      request.workspaceId,
      taskId,
      transitionId,
    );
    return { ok: true };
  }

  @Patch(":id")
  async update(
    @Req() request: WorkspaceRequest,
    @Param("id") taskId: string,
    @Body(zodPipe(UpdateTaskBodySchema)) body: UpdateTaskBody,
  ) {
    return this.withMirrors(request, taskId, () =>
      this.tasksService.update(request.workspaceId, taskId, body),
    );
  }

  @Delete(":id")
  async remove(
    @Req() request: WorkspaceRequest,
    @Param("id") taskId: string,
    @Body(zodPipe(DeleteTaskBodySchema)) body: DeleteTaskBody,
  ) {
    const removedIds = await this.tasksService.remove(
      request.workspaceId,
      taskId,
      body,
    );
    this.mirrorToGoogle(request, removedIds);
    return { ok: true };
  }

  /** Mirrors the task and every occurrence of its series that the change reached. */
  private async withMirrors<Result>(
    request: WorkspaceRequest,
    taskId: string,
    change: () => Promise<Result>,
  ) {
    const since = new Date();
    const result = await change();
    this.mirrorToGoogle(
      request,
      await this.tasksService.changedOccurrenceIds(
        request.workspaceId,
        taskId,
        since,
      ),
    );
    return result;
  }

  /** Keeps the tasks' "[Task]" events in Google in step; it runs after the response. */
  private mirrorToGoogle(request: WorkspaceRequest, taskIds: string[]) {
    void this.googleCalendar.pushTasks(
      request.userId,
      request.workspaceId,
      taskIds,
    );
  }
}

@Controller("series")
@UseGuards(WorkspaceGuard)
export class SeriesController {
  constructor(
    private readonly recurrence: RecurrenceService,
    private readonly googleCalendar: GoogleCalendarService,
  ) {}

  @Post(":seriesId/exceptions")
  async exception(
    @Req() request: WorkspaceRequest,
    @Param("seriesId") seriesId: string,
    @Body(zodPipe(CreateSeriesExceptionBodySchema))
    body: CreateSeriesExceptionBody,
  ) {
    await this.recurrence.addException(
      request.workspaceId,
      seriesId,
      body.occurrenceKey,
      body.kind,
    );
    this.refreshUpcoming(request);
    return { ok: true };
  }

  @Post(":seriesId/stop")
  async stop(
    @Req() request: WorkspaceRequest,
    @Param("seriesId") seriesId: string,
    @Body(zodPipe(StopSeriesBodySchema)) body: StopSeriesBody,
  ) {
    await this.recurrence.stop(request.workspaceId, seriesId, body.openTaskId);
    this.refreshUpcoming(request);
    return { ok: true };
  }

  @Delete(":seriesId")
  async remove(
    @Req() request: WorkspaceRequest,
    @Param("seriesId") seriesId: string,
  ) {
    const result = await this.recurrence.deleteSeries(
      request.workspaceId,
      seriesId,
    );
    this.refreshUpcoming(request);
    return result;
  }

  /** The series' coming dates in Google follow it; it runs after the response. */
  private refreshUpcoming(request: WorkspaceRequest) {
    void this.googleCalendar.syncUpcoming(request.userId, request.workspaceId);
  }
}
