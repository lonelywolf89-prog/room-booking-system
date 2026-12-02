import { ForbiddenException, HttpException, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';
import { FRONTEND_ORIGIN, readSessionCookie } from './session-cookie.js';

export type AuthenticatedRequest = Request & {
  user: Awaited<ReturnType<AuthService['currentUser']>>;
};

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    request.user = await this.auth.currentUser(readSessionCookie(request));
    return true;
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (request.user?.role !== 'ADMIN' || request.user.mustChangePassword) {
      throw new ForbiddenException('Administrator access is required.');
    }
    return true;
  }
}

@Injectable()
export class PasswordChangedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user || request.user.mustChangePassword) {
      throw new ForbiddenException('Change your temporary password before booking.');
    }
    return true;
  }
}

@Injectable()
export class BrowserOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    // Reject cross-origin writes, including login CSRF; non-browser clients must send this header too.
    if (request.headers.origin !== FRONTEND_ORIGIN) throw new ForbiddenException('Request origin is not allowed.');
    return true;
  }
}

@Injectable()
export class LoginRateGuard implements CanActivate {
  // Single-process development limit. A multi-server deployment needs a shared store.
  private readonly attempts = new Map<string, { count: number; expires: number }>();

  canActivate(context: ExecutionContext): boolean {
    const now = Date.now();
    for (const [key, value] of this.attempts) {
      if (value.expires <= now) this.attempts.delete(key);
    }
    const request = context.switchToHttp().getRequest<Request>();
    const key = request.ip ?? request.socket.remoteAddress ?? 'unknown';
    const entry = this.attempts.get(key) ?? { count: 0, expires: now + 60_000 };
    if (entry.count >= 10 || (!this.attempts.has(key) && this.attempts.size >= 1000)) {
      throw new HttpException('Too many login attempts. Try again in a minute.', 429);
    }
    entry.count++;
    this.attempts.set(key, entry);
    return true;
  }
}
