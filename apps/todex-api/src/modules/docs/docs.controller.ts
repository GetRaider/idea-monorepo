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
  CreateDocBodySchema,
  CreateGoalCommentBodySchema,
  ListDocsQuerySchema,
  UpdateDocBodySchema,
} from "@repo/api/todex";
import type {
  CreateDocBody,
  CreateGoalCommentBody,
  ListDocsQuery,
  UpdateDocBody,
} from "@repo/api/todex";

import {
  WorkspaceGuard,
  type WorkspaceRequest,
} from "../../guards/workspace.guard";
import { zodPipe } from "../../pipes/zod-validation.pipe";
import { DocsService } from "./docs.service";
import { GoalActivityService } from "./goal-activity.service";

@Controller("docs")
@UseGuards(WorkspaceGuard)
export class DocsController {
  constructor(
    private readonly docsService: DocsService,
    private readonly goalActivityService: GoalActivityService,
  ) {}

  @Get()
  async list(
    @Req() request: WorkspaceRequest,
    @Query(zodPipe(ListDocsQuerySchema)) query: ListDocsQuery,
  ) {
    return this.docsService.list(request.workspaceId, query);
  }

  @Post()
  async create(
    @Req() request: WorkspaceRequest,
    @Body(zodPipe(CreateDocBodySchema)) body: CreateDocBody,
  ) {
    return this.docsService.create(request.workspaceId, body);
  }

  @Get(":id")
  async get(@Req() request: WorkspaceRequest, @Param("id") docId: string) {
    return this.docsService.get(request.workspaceId, docId);
  }

  @Patch(":id")
  async update(
    @Req() request: WorkspaceRequest,
    @Param("id") docId: string,
    @Body(zodPipe(UpdateDocBodySchema)) body: UpdateDocBody,
  ) {
    return this.docsService.update(request.workspaceId, docId, body);
  }

  @Delete(":id")
  async remove(@Req() request: WorkspaceRequest, @Param("id") docId: string) {
    await this.docsService.remove(request.workspaceId, docId);
    return { ok: true };
  }

  @Get(":id/tasks")
  async tasks(@Req() request: WorkspaceRequest, @Param("id") docId: string) {
    return this.docsService.listTasks(request.workspaceId, docId);
  }

  @Get(":id/activity")
  async activity(@Req() request: WorkspaceRequest, @Param("id") docId: string) {
    return this.goalActivityService.list(request.workspaceId, docId);
  }

  @Post(":id/comments")
  async comment(
    @Req() request: WorkspaceRequest,
    @Param("id") docId: string,
    @Body(zodPipe(CreateGoalCommentBodySchema)) body: CreateGoalCommentBody,
  ) {
    return this.goalActivityService.comment(
      request.workspaceId,
      docId,
      body.text,
    );
  }

  @Delete(":id/comments/:commentId")
  async removeComment(
    @Req() request: WorkspaceRequest,
    @Param("id") docId: string,
    @Param("commentId") commentId: string,
  ) {
    await this.goalActivityService.removeComment(
      request.workspaceId,
      docId,
      commentId,
    );
    return { ok: true };
  }
}
