import { createHash } from 'node:crypto';
import type { ExecutionContext } from '@nestjs/common';
import type { Request, Response } from 'express';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { BrowserOriginGuard, LoginRateGuard, PasswordChangedGuard, SessionGuard } from './auth.guards.js';
import { LoginDto } from './dto/login.dto.js';
import { FRONTEND_ORIGIN, readSessionCookie, SESSION_COOKIE } from './session-cookie.js';
import { hashPassword, verifyPassword } from './password.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';

vi.mock('./password.js', () => ({ verifyPassword: vi.fn(), hashPassword: vi.fn().mockResolvedValue('new-password-hash') }));

const safeUser = { id: 1, username: 'admin', name: 'Admin', email: 'admin@example.com', role: 'ADMIN', mustChangePassword: false };
const token = 'a'.repeat(64);
const digest = createHash('sha256').update(token).digest('hex');
function context(request: unknown): ExecutionContext {
  return { switchToHttp: () => ({ getRequest: () => request }) } as ExecutionContext;
}

describe('authentication', () => {
  function setup() {
    const db = {
      user: {
        findUnique: vi.fn().mockResolvedValue({ ...safeUser, passwordHash: 'stored-password-hash', isActive: true }),
        update: vi.fn().mockResolvedValue(safeUser),
      },
      $queryRaw: vi.fn().mockResolvedValue([{ id: 1 }]),
      $transaction: vi.fn(),
      session: {
        create: vi.fn().mockResolvedValue({ user: safeUser }),
        findUnique: vi.fn().mockResolvedValue({ expiresAt: new Date(Date.now() + 60000), user: { ...safeUser, isActive: true } }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    db.$transaction.mockImplementation((run: (tx: typeof db) => unknown) => run(db));
    vi.mocked(verifyPassword).mockResolvedValue(true);
    return { db, auth: new AuthService(db as unknown as PrismaService) };
  }

  afterEach(() => vi.restoreAllMocks());

  it('normalizes username and stores only a hash of a fresh token', async () => {
    const { auth, db } = setup();
    const result = await auth.login(' ADMIN ', 'test password');
    expect(db.user.findUnique).toHaveBeenCalledWith({ where: { username: 'admin' } });
    expect(result.token).toMatch(/^[a-f0-9]{64}$/);
    expect(result.user).toEqual(safeUser);
    const stored = db.session.create.mock.calls[0][0].data;
    expect(stored.tokenHash).toBe(createHash('sha256').update(result.token).digest('hex'));
    expect(JSON.stringify(stored)).not.toContain(result.token);
    expect(stored.expiresAt.getTime() - Date.now()).toBeGreaterThan(7 * 60 * 60 * 1000);
  });

  it.each(['missing', 'disabled', 'wrong-password'])('rejects %s login with the same message', async (scenario) => {
    const { auth, db } = setup();
    if (scenario === 'missing') db.user.findUnique.mockResolvedValue(null);
    if (scenario === 'disabled') db.user.findUnique.mockResolvedValue({ ...safeUser, passwordHash: 'hash', isActive: false });
    if (scenario === 'wrong-password') vi.mocked(verifyPassword).mockResolvedValue(false);
    await expect(auth.login('admin', 'test password')).rejects.toThrow('Username or password is incorrect.');
    expect(db.session.create).not.toHaveBeenCalled();
  });

  it('returns safe current-user fields and checks a hashed session token', async () => {
    const { auth, db } = setup();
    expect(await auth.currentUser(token)).toEqual(safeUser);
    expect(db.session.findUnique.mock.calls[0][0].where).toEqual({ tokenHash: digest });
  });

  it.each(['missing', 'expired', 'disabled'])('rejects a %s session', async (scenario) => {
    const { auth, db } = setup();
    db.session.findUnique.mockResolvedValue(scenario === 'missing' ? null : {
      expiresAt: new Date(Date.now() + (scenario === 'expired' ? -1000 : 60000)),
      user: { ...safeUser, isActive: scenario !== 'disabled' },
    });
    await expect(auth.currentUser(token)).rejects.toMatchObject({ status: 401 });
  });

  it('rejects malformed tokens without a database lookup and deletes sessions on logout', async () => {
    const { auth, db } = setup();
    await expect(auth.currentUser('bad-token')).rejects.toMatchObject({ status: 401 });
    expect(db.session.findUnique).not.toHaveBeenCalled();
    await auth.logout(token);
    expect(db.session.deleteMany).toHaveBeenCalledWith({ where: { tokenHash: digest } });
  });

  it('sets an HttpOnly cookie and excludes the token from the login response body', async () => {
    const { auth } = setup();
    vi.spyOn(auth, 'login').mockResolvedValue({ user: safeUser, token, expiresAt: new Date() } as Awaited<ReturnType<AuthService['login']>>);
    vi.spyOn(auth, 'logout').mockResolvedValue();
    const controller = new AuthController(auth);
    const response = { cookie: vi.fn(), clearCookie: vi.fn() };
    const request = { headers: { cookie: `${SESSION_COOKIE}=${token}` } } as Request;
    const result = await controller.login({ username: 'admin', password: 'test' }, request, response as unknown as Response);
    expect(result).toEqual(safeUser);
    expect(response.cookie).toHaveBeenCalledWith(SESSION_COOKIE, token, expect.objectContaining({ httpOnly: true, sameSite: 'strict', path: '/' }));
    await controller.logout(request, response as unknown as Response);
    expect(auth.logout).toHaveBeenCalledWith(token);
    expect(response.clearCookie).toHaveBeenCalled();
  });

  it('checks browser origins and limits repeated login requests', () => {
    const guard = new BrowserOriginGuard();
    expect(guard.canActivate(context({ headers: { origin: FRONTEND_ORIGIN } }))).toBe(true);
    expect(() => guard.canActivate(context({ headers: { origin: 'https://untrusted.example' } }))).toThrow();
    expect(() => guard.canActivate(context({ headers: {} }))).toThrow();
    const limiter = new LoginRateGuard();
    const request = context({ ip: '127.0.0.1' });
    for (let i = 0; i < 10; i++) expect(limiter.canActivate(request)).toBe(true);
    expect(() => limiter.canActivate(request)).toThrow('Too many login attempts');
  });

  it('reads only a valid, unambiguous cookie and attaches the authenticated user', async () => {
    const { auth } = setup();
    const request = { headers: { cookie: `other=value; ${SESSION_COOKIE}=${token}` } } as Request;
    expect(readSessionCookie(request)).toBe(token);
    expect(readSessionCookie({ headers: { cookie: `${SESSION_COOKIE}=${token}; ${SESSION_COOKIE}=${token}` } } as Request)).toBeUndefined();
    await new SessionGuard(auth).canActivate(context(request));
    expect(request).toHaveProperty('user', safeUser);
  });

  it.each(['ab', 'x'.repeat(33), 'two words', 'admin@example.com'])('rejects invalid username %s', async (username) => {
    const input = plainToInstance(LoginDto, { username, password: 'a test passphrase' });
    expect((await validate(input)).map(error => error.property)).toContain('username');
  });

  it('rejects the old email-only login payload', async () => {
    const input = plainToInstance(LoginDto, { email: 'admin@example.com', password: 'a test passphrase' });
    const errors = await validate(input, { whitelist: true, forbidNonWhitelisted: true });
    expect(errors.map(error => error.property)).toEqual(expect.arrayContaining(['username', 'email']));
  });

  it('validates login input and normalizes username without modifying the password', async () => {
    const input = plainToInstance(LoginDto, { username: ' ADMIN ', password: ' a long passphrase ' });
    expect(await validate(input)).toHaveLength(0);
    expect(input.username).toBe('admin');
    expect(input.password).toBe(' a long passphrase ');
    expect((await validate(plainToInstance(LoginDto, { username: 'bad@name', password: 'x'.repeat(129) }))).length).toBeGreaterThan(0);
  });

  it('changes the password, clears the temporary flag, removes old sessions and creates a new token', async () => {
    const { auth, db } = setup();
    const result = await auth.changePassword(1, 'old passphrase', 'A new long passphrase');
    expect(hashPassword).toHaveBeenCalledWith('A new long passphrase');
    expect(db.user.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { passwordHash: 'new-password-hash', mustChangePassword: false } });
    expect(db.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 1 } });
    expect(db.session.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(db.session.create.mock.invocationCallOrder[0]);
    expect(result.token).toMatch(/^[a-f0-9]{64}$/);
    expect(db.$transaction).toHaveBeenCalledOnce();
  });

  it('rejects a wrong current password or reusing the same password without changing data', async () => {
    const { auth, db } = setup();
    vi.mocked(verifyPassword).mockResolvedValue(false);
    await expect(auth.changePassword(1, 'wrong', 'A new long passphrase')).rejects.toMatchObject({ status: 401 });
    vi.mocked(verifyPassword).mockResolvedValue(true);
    await expect(auth.changePassword(1, 'Same long passphrase', 'Same long passphrase')).rejects.toMatchObject({ status: 400 });
    expect(db.user.update).not.toHaveBeenCalled();
    expect(db.session.create).not.toHaveBeenCalled();
  });

  it.each(['login', 'changePassword'])('rechecks account changes during %s before creating a session', async operation => {
    const { auth, db } = setup();
    db.user.findUnique.mockResolvedValueOnce({ ...safeUser, isActive: true, passwordHash: 'old-hash' })
      .mockResolvedValueOnce({ ...safeUser, isActive: true, passwordHash: 'changed-hash' });
    const result = operation === 'login'
      ? auth.login('admin', 'old password')
      : auth.changePassword(1, 'old password', 'A new long passphrase');
    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(db.session.create).not.toHaveBeenCalled();
  });

  it('blocks temporary-password users from booking access', () => {
    const guard = new PasswordChangedGuard();
    expect(() => guard.canActivate(context({ user: { mustChangePassword: true } }))).toThrow('Change your temporary password');
    expect(guard.canActivate(context({ user: { mustChangePassword: false } }))).toBe(true);
  });

  it('validates new password length without trimming it', async () => {
    const valid = plainToInstance(ChangePasswordDto, { currentPassword: 'old', newPassword: ' A new passphrase ' });
    expect(await validate(valid)).toHaveLength(0);
    expect(valid.newPassword).toBe(' A new passphrase ');
    expect(await validate(plainToInstance(ChangePasswordDto, { currentPassword: '', newPassword: 'short' }))).toHaveLength(2);
  });
});
