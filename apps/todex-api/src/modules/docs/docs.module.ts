import { Module } from "@nestjs/common";

import { RelationsModule } from "../relations/relations.module";
import { WorkspaceModule } from "../workspace/workspace.module";
import { DocsController } from "./docs.controller";
import { DocsService } from "./docs.service";
import { GoalActivityService } from "./goal-activity.service";

@Module({
  imports: [WorkspaceModule, RelationsModule],
  controllers: [DocsController],
  providers: [DocsService, GoalActivityService],
  exports: [DocsService],
})
export class DocsModule {}
