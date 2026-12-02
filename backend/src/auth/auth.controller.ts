import { Body, Controller, Get, Header, HttpCode, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { BrowserOriginGuard, LoginRateGuard, SessionGuard, type AuthenticatedRequest } from './auth.guards.js';
import { readSessionCookie, SESSION_COOKIE, sessionCookieOptions } from './session-cookie.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @UseGuards(BrowserOriginGuard, LoginRateGuard)
  async login(@Body() input: LoginDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.login(input.username, input.password);
    // A successful new login replaces this browser's old session.
    await this.auth.logout(readSessionCookie(request));
    response.cookie(SESSION_COOKIE, result.token, { ...sessionCookieOptions(), expires: result.expiresAt });
    return result.user;
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @UseGuards(SessionGuard)
  me(@Req() request: AuthenticatedRequest) {
    return request.user;
  }

  @Post('change-password')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @UseGuards(BrowserOriginGuard, SessionGuard, LoginRateGuard)
  async changePassword(@Body() input: ChangePasswordDto, @Req() request: AuthenticatedRequest, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.changePassword(request.user.id, input.currentPassword, input.newPassword);
    response.cookie(SESSION_COOKIE, result.token, { ...sessionCookieOptions(), expires: result.expiresAt });
    return result.user;
  }

  @Post('logout')
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  @UseGuards(BrowserOriginGuard)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auth.logout(readSessionCookie(request));
    response.clearCookie(SESSION_COOKIE, sessionCookieOptions());
  }
}
