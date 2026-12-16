import { Controller, Get, Inject } from "@nestjs/common";

import type { AuthUser } from "../auth/auth.service";
import { CurrentUser } from "../auth/current-user";
import { HabitsService } from "./habits.service";

@Controller("marketplace")
export class MarketplaceController {
  constructor(
    @Inject(HabitsService) private readonly habitsService: HabitsService,
  ) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.habitsService.listMarketplace(user.id);
  }
}
