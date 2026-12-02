import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AdminGuard, BrowserOriginGuard, LoginRateGuard, PasswordChangedGuard, SessionGuard } from './auth.guards.js';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController],
  providers: [AuthService, AdminGuard, BrowserOriginGuard, LoginRateGuard, PasswordChangedGuard, SessionGuard],
  exports: [AuthService, AdminGuard, BrowserOriginGuard, PasswordChangedGuard, SessionGuard],
})
export class AuthModule {}
