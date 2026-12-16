import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import type { Request, Response } from "express";

import {
  signInSchema,
  signUpSchema,
  type SignInInput,
  type SignUpInput,
} from "@repo/evolin-shared";

import { ZodPipe } from "../http/zod.pipe";
import { AuthService, type AuthUser } from "./auth.service";
import { CurrentUser } from "./current-user";
import { Public } from "./public";
import {
  clearSessionCookie,
  readSessionCookie,
  setSessionCookie,
} from "./session-cookie";

@Controller()
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Public()
  @Post("auth/sign-up")
  @HttpCode(201)
  async signUp(
    @Body(new ZodPipe(signUpSchema)) body: SignUpInput,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.signUp(body);
    setSessionCookie(response, result.token);
    return result.user;
  }

  @Public()
  @Post("auth/sign-in")
  @HttpCode(200)
  async signIn(
    @Body(new ZodPipe(signInSchema)) body: SignInInput,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.signIn(body);
    setSessionCookie(response, result.token);
    return result.user;
  }

  @Post("auth/sign-out")
  @HttpCode(204)
  async signOut(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.authService.signOut(readSessionCookie(request.headers.cookie));
    clearSessionCookie(response);
  }

  @Get("me")
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }
}
