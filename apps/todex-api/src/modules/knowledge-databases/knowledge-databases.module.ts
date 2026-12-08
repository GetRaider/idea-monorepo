import { Module } from "@nestjs/common";

import { DocsModule } from "../docs/docs.module";
import { KnowledgeDatabasesController } from "./knowledge-databases.controller";
import { KnowledgeDatabasesService } from "./knowledge-databases.service";

@Module({
  imports: [DocsModule],
  controllers: [KnowledgeDatabasesController],
  providers: [KnowledgeDatabasesService],
  exports: [KnowledgeDatabasesService],
})
export class KnowledgeDatabasesModule {}
