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
  CreateDocDatabaseSchema,
  RenameDocDatabaseSchema,
  CreateDocDatabasePropertySchema,
  PatchDocDatabaseCellSchema,
  UpdateDocDatabasePropertySchema,
  UpdateDocDatabaseViewSchema,
  UpdateDocDatabasePageSchema,
} from "@repo/api/todex";
import type {
  CreateDocDatabase,
  RenameDocDatabase,
  CreateDocDatabaseProperty,
  PatchDocDatabaseCell,
  UpdateDocDatabaseProperty,
  UpdateDocDatabaseView,
  UpdateDocDatabasePage,
} from "@repo/api/todex";
import {
  WorkspaceGuard,
  type WorkspaceRequest,
} from "../../guards/workspace.guard";
import { zodPipe } from "../../pipes/zod-validation.pipe";
import { DocDatabasesService } from "./doc-databases.service";

@Controller("doc-databases")
@UseGuards(WorkspaceGuard)
export class DocDatabasesController {
  constructor(private readonly service: DocDatabasesService) {}

  @Post()
  create(
    @Req() request: WorkspaceRequest,
    @Body(zodPipe(CreateDocDatabaseSchema)) body: CreateDocDatabase,
  ) {
    return this.service.create(request.workspaceId, body);
  }

  @Get(":id")
  get(@Req() request: WorkspaceRequest, @Param("id") id: string) {
    return this.service.get(request.workspaceId, id);
  }

  @Patch(":id")
  rename(
    @Req() request: WorkspaceRequest,
    @Param("id") id: string,
    @Body(zodPipe(RenameDocDatabaseSchema)) body: RenameDocDatabase,
  ) {
    return this.service.rename(request.workspaceId, id, body);
  }

  @Post(":id/properties")
  addProperty(
    @Req() request: WorkspaceRequest,
    @Param("id") id: string,
    @Body(zodPipe(CreateDocDatabasePropertySchema))
    body: CreateDocDatabaseProperty,
  ) {
    return this.service.addProperty(request.workspaceId, id, body);
  }

  @Patch(":id/properties/:propertyId")
  updateProperty(
    @Req() request: WorkspaceRequest,
    @Param("id") id: string,
    @Param("propertyId") propertyId: string,
    @Body(zodPipe(UpdateDocDatabasePropertySchema))
    body: UpdateDocDatabaseProperty,
  ) {
    return this.service.updateProperty(
      request.workspaceId,
      id,
      propertyId,
      body,
    );
  }

  @Delete(":id/properties/:propertyId")
  deleteProperty(
    @Req() request: WorkspaceRequest,
    @Param("id") id: string,
    @Param("propertyId") propertyId: string,
  ) {
    return this.service.deleteProperty(request.workspaceId, id, propertyId);
  }

  @Post(":id/rows")
  addRow(@Req() request: WorkspaceRequest, @Param("id") id: string) {
    return this.service.addRow(request.workspaceId, id);
  }

  @Get(":id/rows/:rowId")
  getRowPage(
    @Req() request: WorkspaceRequest,
    @Param("id") id: string,
    @Param("rowId") rowId: string,
  ) {
    return this.service.getRowPage(request.workspaceId, id, rowId);
  }

  @Patch(":id/rows/:rowId/page")
  updateRowPage(
    @Req() request: WorkspaceRequest,
    @Param("id") id: string,
    @Param("rowId") rowId: string,
    @Body(zodPipe(UpdateDocDatabasePageSchema)) body: UpdateDocDatabasePage,
  ) {
    return this.service.updateRowPage(request.workspaceId, id, rowId, body);
  }

  @Patch(":id/rows/:rowId")
  patchCell(
    @Req() request: WorkspaceRequest,
    @Param("id") id: string,
    @Param("rowId") rowId: string,
    @Body(zodPipe(PatchDocDatabaseCellSchema)) body: PatchDocDatabaseCell,
  ) {
    return this.service.patchCell(request.workspaceId, id, rowId, body);
  }

  @Delete(":id/rows/:rowId")
  removeRow(
    @Req() request: WorkspaceRequest,
    @Param("id") id: string,
    @Param("rowId") rowId: string,
  ) {
    return this.service.removeRow(request.workspaceId, id, rowId);
  }

  @Patch(":id/view")
  updateView(
    @Req() request: WorkspaceRequest,
    @Param("id") id: string,
    @Body(zodPipe(UpdateDocDatabaseViewSchema)) body: UpdateDocDatabaseView,
  ) {
    return this.service.updateView(request.workspaceId, id, body);
  }
}
