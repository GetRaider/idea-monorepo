import { Module } from "@nestjs/common";

import { HabitsController } from "./habits.controller";
import { HabitsService } from "./habits.service";
import { MarketplaceController } from "./marketplace.controller";

@Module({
  controllers: [HabitsController, MarketplaceController],
  providers: [HabitsService],
})
export class HabitsModule {}
