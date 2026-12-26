import { Module } from "@nestjs/common";

import { DocTemplatesController } from "./doc-templates.controller";
import { DocTemplatesService } from "./doc-templates.service";

@Module({
  controllers: [DocTemplatesController],
  providers: [DocTemplatesService],
})
export class DocTemplatesModule {}
