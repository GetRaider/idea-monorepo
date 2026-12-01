import { Module } from "@nestjs/common";
import { DocDatabasesController } from "./doc-databases.controller";
import { DocDatabasesService } from "./doc-databases.service";

@Module({
  controllers: [DocDatabasesController],
  providers: [DocDatabasesService],
})
export class DocDatabasesModule {}
