import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashPassword, verifyPassword } from './password.js';

export const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;
const publicUserFields = {
  id: true, username: true, name: true, email: true, role: true, mustChangePassword: true,
} as const;

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  private tokenHash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async login(username: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { username: username.trim().toLowerCase() } });
    // Unknown accounts still perform a password derivation, avoiding a quick user-existence check.
    const dummyHash = `scrypt:v1:${'0'.repeat(32)}:${'0'.repeat(128)}`;
    const valid = await verifyPassword(password, user?.passwordHash ?? dummyHash);
    if (!user || !valid || !user.isActive) {
      throw new UnauthorizedException('Username or password is incorrect.');
    }
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
    const session = await this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${user.id} FOR UPDATE`;
      const current = await tx.user.findUnique({ where: { id: user.id } });
      if (!current?.isActive || current.passwordHash !== user.passwordHash) {
        throw new UnauthorizedException('Username or password is incorrect.');
      }
      await tx.session.deleteMany({ where: { userId: user.id, expiresAt: { lte: new Date() } } });
      return tx.session.create({
        data: { userId: user.id, tokenHash: this.tokenHash(token), expiresAt },
        select: { user: { select: publicUserFields } },
      });
    });
    return { token, expiresAt, user: session.user };
  }

  async changePassword(userId: number, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.isActive || !(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new UnauthorizedException('Current password is incorrect or account unavailable.');
    }
    if (currentPassword === newPassword) throw new BadRequestException('Choose a different password.');
    const passwordHash = await hashPassword(newPassword);
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
    const session = await this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      const current = await tx.user.findUnique({ where: { id: userId } });
      if (!current?.isActive || current.passwordHash !== user.passwordHash) {
        throw new UnauthorizedException('Account changed. Please log in again.');
      }
      await tx.user.update({ where: { id: userId }, data: { passwordHash, mustChangePassword: false } });
      await tx.session.deleteMany({ where: { userId } });
      return tx.session.create({
        data: { userId, tokenHash: this.tokenHash(token), expiresAt },
        select: { user: { select: publicUserFields } },
      });
    });
    return { token, expiresAt, user: session.user };
  }

  async currentUser(token?: string) {
    if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new UnauthorizedException('Please log in.');
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: this.tokenHash(token) },
      select: { expiresAt: true, user: { select: { ...publicUserFields, isActive: true } } },
    });
    if (!session || session.expiresAt.getTime() <= Date.now() || !session.user.isActive) {
      throw new UnauthorizedException('Session expired or account unavailable. Please log in.');
    }
    const { isActive: _isActive, ...user } = session.user;
    return user;
  }

  async logout(token?: string): Promise<void> {
    if (token && /^[a-f0-9]{64}$/.test(token)) {
      await this.prisma.session.deleteMany({ where: { tokenHash: this.tokenHash(token) } });
    }
  }
}
