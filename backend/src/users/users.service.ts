import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { hashPassword } from '../auth/password.js';
import { CreateUserDto } from './dto/create-user.dto.js';

const userFields = {
  id: true, username: true, name: true, email: true, role: true, isActive: true,
  mustChangePassword: true, createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.user.findMany({ select: userFields, orderBy: { name: 'asc' } });
  }

  async create(input: CreateUserDto) {
    const passwordHash = await hashPassword(input.temporaryPassword);
    try {
      return await this.prisma.user.create({
        data: {
          username: input.username.trim().toLowerCase(),
          name: input.name.trim(), email: input.email.trim().toLowerCase(), passwordHash,
          role: 'USER', isActive: true, mustChangePassword: true,
        },
        select: userFields,
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('This username or email is already registered.');
      }
      throw error;
    }
  }

  async setActive(id: number, isActive: boolean, actorId: number) {
    if (id === actorId) throw new ForbiddenException('You cannot change your own account status here.');
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id }, select: { role: true } });
      if (!user) throw new NotFoundException('User not found.');
      if (user.role === 'ADMIN') throw new ForbiddenException('Administrator accounts cannot be changed here.');
      const updated = await tx.user.update({ where: { id }, data: { isActive }, select: userFields });
      if (!isActive) {
        // Invalidated sessions must not become usable again if the account is reactivated.
        await tx.session.deleteMany({ where: { userId: id } });
      }
      return updated;
    });
  }
}
