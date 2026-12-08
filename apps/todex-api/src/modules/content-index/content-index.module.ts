import { Global, Module } from "@nestjs/common";

import { PreferencesModule } from "../preferences/preferences.module";
import { ContentIndexQueue } from "./content-index.queue";

@Global()
@Module({
  imports: [PreferencesModule],
  providers: [ContentIndexQueue],
  exports: [ContentIndexQueue],
})
export class ContentIndexModule {}
