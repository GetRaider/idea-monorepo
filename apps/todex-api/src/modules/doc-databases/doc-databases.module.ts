import { Module } from "@nestjs/common";

import { DocsModule } from "../docs/docs.module";
import { DocDatabasesController } from "./doc-databases.controller";
import { DocDatabasesService } from "./doc-databases.service";

@Module({
  imports: [DocsModule],
  controllers: [DocDatabasesController],
  providers: [DocDatabasesService],
  exports: [DocDatabasesService],
})
export class DocDatabasesModule {}
