import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Prisma } from '@prisma/client';
import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { AdminGuard, BrowserOriginGuard, SessionGuard } from '../auth/auth.guards.js';
import { hashPassword } from '../auth/password.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UserStatusDto } from './dto/user-status.dto.js';
import { UsersService } from './users.service.js';
import { UsersController } from './users.controller.js';

vi.mock('../auth/password.js', () => ({ hashPassword: vi.fn().mockResolvedValue('salted-password-hash') }));

describe('admin user management', () => {
  const input = { username: ' NEW.USER ', name: ' New User ', email: ' USER@example.com ', temporaryPassword: 'A temporary test passphrase' };
  function setup() {
    const db = {
      user: {
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockResolvedValue({ id: 2, role: 'USER' }),
        findUnique: vi.fn().mockResolvedValue({ role: 'USER' }),
        update: vi.fn().mockResolvedValue({ id: 2, isActive: false }),
      },
      session: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
      $transaction: vi.fn(),
    };
    db.$transaction.mockImplementation((run: (tx: typeof db) => unknown) => run(db));
    return { db, service: new UsersService(db as unknown as PrismaService) };
  }

  it('creates only a normal user with a hash and marks the password temporary', async () => {
    const { db, service } = setup();
    await service.create(input);
    expect(hashPassword).toHaveBeenCalledWith(input.temporaryPassword);
    const args = db.user.create.mock.calls[0][0];
    expect(args.data).toEqual({
      username: 'new.user', name: 'New User', email: 'user@example.com', passwordHash: 'salted-password-hash',
      role: 'USER', isActive: true, mustChangePassword: true,
    });
    expect(args.select).not.toHaveProperty('passwordHash');
    expect(args.data).not.toHaveProperty('temporaryPassword');
  });

  it('does not select password hashes when listing accounts', async () => {
    const { db, service } = setup();
    await service.findAll();
    expect(db.user.findMany.mock.calls[0][0].select).not.toHaveProperty('passwordHash');
  });

  it('returns 409 for an existing username or email', async () => {
    const { db, service } = setup();
    db.user.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: '6.19.3' }));
    await expect(service.create(input)).rejects.toMatchObject({ status: 409 });
  });

  it('deactivates a user and removes sessions in the same transaction', async () => {
    const { db, service } = setup();
    await service.setActive(2, false, 1);
    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(db.user.update.mock.calls[0][0].data).toEqual({ isActive: false });
    expect(db.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 2 } });
  });

  it('reactivates a user without creating any sessions', async () => {
    const { db, service } = setup();
    await service.setActive(2, true, 1);
    expect(db.user.update.mock.calls[0][0].data).toEqual({ isActive: true });
    expect(db.session.deleteMany).not.toHaveBeenCalled();
  });

  it('rejects self-deactivation and changes to administrator accounts', async () => {
    const { db, service } = setup();
    await expect(service.setActive(1, false, 1)).rejects.toMatchObject({ status: 403 });
    db.user.findUnique.mockResolvedValue({ role: 'ADMIN' });
    await expect(service.setActive(3, false, 1)).rejects.toMatchObject({ status: 403 });
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it('returns 404 for a missing account', async () => {
    const { db, service } = setup();
    db.user.findUnique.mockResolvedValue(null);
    await expect(service.setActive(999, false, 1)).rejects.toMatchObject({ status: 404 });
  });

  it('allows only an admin with a permanent password through the admin guard', () => {
    const guard = new AdminGuard();
    const context = (user: unknown) => ({ switchToHttp: () => ({ getRequest: () => ({ user }) }) }) as ExecutionContext;
    expect(guard.canActivate(context({ role: 'ADMIN', mustChangePassword: false }))).toBe(true);
    for (const user of [undefined, { role: 'USER' }, { role: 'ADMIN', mustChangePassword: true }]) {
      expect(() => guard.canActivate(context(user))).toThrow('Administrator access');
    }
  });

  it('attaches session, admin, and write-origin guards to the endpoints', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, UsersController)).toEqual([SessionGuard, AdminGuard]);
    expect(Reflect.getMetadata(GUARDS_METADATA, UsersController.prototype.create)).toEqual([BrowserOriginGuard]);
    expect(Reflect.getMetadata(GUARDS_METADATA, UsersController.prototype.setActive)).toEqual([BrowserOriginGuard]);
  });

  it('validates account input and rejects attempted role assignment', async () => {
    const dto = plainToInstance(CreateUserDto, input);
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.email).toBe('user@example.com');
    expect(dto.username).toBe('new.user');
    const invalid = plainToInstance(CreateUserDto, { ...input, role: 'ADMIN', temporaryPassword: 'short', name: '   ' });
    const errors = await validate(invalid, { whitelist: true, forbidNonWhitelisted: true });
    expect(errors.map(error => error.property)).toEqual(expect.arrayContaining(['role', 'temporaryPassword', 'name']));
    expect(await validate(plainToInstance(UserStatusDto, { isActive: 'false' }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(UserStatusDto, { isActive: false }))).toHaveLength(0);
  });
});
