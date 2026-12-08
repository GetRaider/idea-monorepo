import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";

import type { WorkspaceRequest } from "../../guards/workspace.guard";
import { PreferencesService } from "../preferences/preferences.service";

@Injectable()
export class AiEnabledGuard implements CanActivate {
  constructor(private readonly preferences: PreferencesService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<WorkspaceRequest>();
    if (!request.userId) throw new UnauthorizedException("Not authenticated");
    const preferences = await this.preferences.get(request.userId);
    if (!preferences.aiEnabled) throw new ForbiddenException("Todex AI is off");
    return true;
  }
}
