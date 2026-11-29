import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RoomFilterDto } from './dto/room-filter.dto.js';

@Injectable()
export class RoomsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(filters: RoomFilterDto) {
    return this.prisma.room.findMany({
      where: {
        isActive: true,
        ...(filters.floor !== undefined && { floor: filters.floor }),
        ...(filters.minCapacity !== undefined && {
          capacity: { gte: filters.minCapacity },
        }),
        ...(filters.facility !== undefined && {
          facilities: { some: { facility: { code: filters.facility } } },
        }),
      },
      include: { facilities: { include: { facility: true } } },
      orderBy: [{ floor: 'asc' }, { name: 'asc' }],
    });
  }
  async findOne(id: number) {
    const room = await this.prisma.room.findUnique({
      where: { id },
      include: {
        facilities: { include: { facility: true } },
        bookings: {
          where: { status: 'CONFIRMED', startTime: { gte: new Date() } },
          orderBy: { startTime: 'asc' },
        },
      },
    });

    if (!room) {
      throw new NotFoundException('Room not found');
    }

    return room;
  }
}
