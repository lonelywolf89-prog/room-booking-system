import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RoomFilterDto } from './dto/room-filter.dto.js';

@Injectable()
export class RoomsService {
  constructor(private readonly prisma: PrismaService) {}

  async todayAvailability(floor?: number) {
    const now = new Date();
    const date = new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const dayStart = new Date(`${date}T00:00:00+08:00`);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    const rooms = await this.prisma.room.findMany({
      where: { isActive: true, ...(floor !== undefined && { floor }) },
      select: {
        id: true, floor: true, name: true, capacity: true,
        bookings: {
          where: { status: 'CONFIRMED', startTime: { gte: dayStart, lt: dayEnd } },
          select: { id: true, title: true, bookedByName: true, startTime: true, endTime: true },
          orderBy: { startTime: 'asc' },
        },
      },
      orderBy: [{ floor: 'asc' }, { name: 'asc' }],
    });
    return {
      date, generatedAt: now.toISOString(),
      opensAt: new Date(`${date}T08:00:00+08:00`).toISOString(),
      closesAt: new Date(`${date}T17:00:00+08:00`).toISOString(),
      rooms,
    };
  }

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
          select: { id: true, title: true, bookedByName: true, startTime: true, endTime: true },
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
