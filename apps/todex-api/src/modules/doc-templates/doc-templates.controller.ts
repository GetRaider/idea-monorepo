import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  CreateDocTemplateBodySchema,
  UpdateDocTemplateBodySchema,
} from "@repo/api/todex";
import type {
  CreateDocTemplateBody,
  UpdateDocTemplateBody,
} from "@repo/api/todex";

import {
  WorkspaceGuard,
  type WorkspaceRequest,
} from "../../guards/workspace.guard";
import { zodPipe } from "../../pipes/zod-validation.pipe";
import { DocTemplatesService } from "./doc-templates.service";

@Controller("doc-templates")
@UseGuards(WorkspaceGuard)
export class DocTemplatesController {
  constructor(private readonly docTemplatesService: DocTemplatesService) {}

  @Get()
  async list(@Req() request: WorkspaceRequest) {
    return this.docTemplatesService.list(request.workspaceId);
  }

  @Post()
  async create(
    @Req() request: WorkspaceRequest,
    @Body(zodPipe(CreateDocTemplateBodySchema)) body: CreateDocTemplateBody,
  ) {
    return this.docTemplatesService.create(request.workspaceId, body);
  }

  @Patch(":id")
  async update(
    @Req() request: WorkspaceRequest,
    @Param("id") templateId: string,
    @Body(zodPipe(UpdateDocTemplateBodySchema)) body: UpdateDocTemplateBody,
  ) {
    return this.docTemplatesService.update(
      request.workspaceId,
      templateId,
      body,
    );
  }

  @Delete(":id")
  async remove(
    @Req() request: WorkspaceRequest,
    @Param("id") templateId: string,
  ) {
    await this.docTemplatesService.remove(request.workspaceId, templateId);
    return { ok: true };
  }
}
