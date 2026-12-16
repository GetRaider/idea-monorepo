import { Controller, Get } from "@nestjs/common";

import { Public } from "./auth/public";

@Public()
@Controller("health")
export class HealthController {
  @Get()
  health() {
    return { status: "ok" as const };
  }
}
