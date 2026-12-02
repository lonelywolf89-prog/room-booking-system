import type { CookieOptions, Request } from 'express';

export const SESSION_COOKIE = 'room_session';
export const FRONTEND_ORIGIN = 'http://localhost:4200';

export function sessionCookieOptions(): CookieOptions {
  return { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/' };
}

export function readSessionCookie(request: Request): string | undefined {
  const values = (request.headers.cookie ?? '').split(';')
    .map(part => part.trim()).filter(part => part.startsWith(`${SESSION_COOKIE}=`));
  if (values.length !== 1) return undefined;
  const value = values[0].slice(SESSION_COOKIE.length + 1);
  return /^[a-f0-9]{64}$/.test(value) ? value : undefined;
}
