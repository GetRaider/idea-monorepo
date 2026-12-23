import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Req,
  UseGuards,
} from "@nestjs/common";
import {
  UpdateWorkspaceBodySchema,
  type UpdateWorkspaceBody,
} from "@repo/api/todex";

import {
  WorkspaceGuard,
  type WorkspaceRequest,
} from "../../guards/workspace.guard";
import { ZodValidationPipe } from "../../pipes/zod-validation.pipe";
import { WorkspaceService } from "./workspace.service";

@Controller("workspaces")
@UseGuards(WorkspaceGuard)
export class WorkspaceController {
  constructor(private readonly workspaceService: WorkspaceService) {}

  @Get()
  async list(@Req() request: WorkspaceRequest) {
    return this.workspaceService.listForUser(
      request.userId,
      request.workspaceId,
    );
  }

  @Patch()
  async update(
    @Req() request: WorkspaceRequest,
    @Body(new ZodValidationPipe(UpdateWorkspaceBodySchema))
    body: UpdateWorkspaceBody,
  ) {
    return this.workspaceService.update(request.workspaceId, body);
  }

  /** The next request of the owner starts a new, empty workspace. */
  @Delete()
  async remove(@Req() request: WorkspaceRequest) {
    if (request.workspaceRole !== "owner") {
      throw new ForbiddenException("Only the owner can delete the workspace");
    }
    await this.workspaceService.remove(request.workspaceId);
    return { ok: true };
  }

  @Get("members")
  async members(@Req() request: WorkspaceRequest) {
    return this.workspaceService.listMemberProfiles(request.workspaceId);
  }

  @Delete("members/:userId")
  async removeMember(
    @Req() request: WorkspaceRequest,
    @Param("userId") userId: string,
  ) {
    await this.workspaceService.removeMember(request.workspaceId, userId);
    return { ok: true };
  }
}
