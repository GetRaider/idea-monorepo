import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";

import { ApiError } from "../http/api-error";
import { AuthService, type AuthUser } from "./auth.service";
import { IS_PUBLIC } from "./public";
import { readSessionCookie } from "./session-cookie";

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(AuthService) private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser }>();
    const user = await this.authService.userFromToken(
      readSessionCookie(request.headers.cookie),
    );
    if (!user) {
      throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
    }

    request.user = user;
    return true;
  }
}
