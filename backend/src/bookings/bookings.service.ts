import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { BookingFilterDto } from './dto/booking-filter.dto.js';
import { Prisma } from '@prisma/client';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { UpdateBookingDto } from './dto/update-booking.dto.js';
import type { AuthenticatedRequest } from '../auth/auth.guards.js';

type BookingActor = AuthenticatedRequest['user'];

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  private canManage(booking: { userId: number | null }, actor: BookingActor): boolean {
    return actor.role === 'ADMIN' || booking.userId === actor.id;
  }

  private assertOwner(booking: { userId: number | null }, actor: BookingActor): void {
    if (!this.canManage(booking, actor)) throw new ForbiddenException('You can only change your own bookings.');
  }

  async findAll(filters: BookingFilterDto, actor: BookingActor) {
    const startOfDay = filters.date
      ? new Date(`${filters.date}T00:00:00+08:00`)
      : undefined;
    const endOfDay = startOfDay
      ? new Date(startOfDay.getTime() + 24 * 60 * 60 * 1000)
      : undefined;

    const bookings = await this.prisma.booking.findMany({
      where: {
        ...(startOfDay && { startTime: { gte: startOfDay, lt: endOfDay } }),
        ...(filters.floor !== undefined && { room: { floor: filters.floor } }),
        ...(filters.roomId !== undefined && { roomId: filters.roomId }),
        ...(filters.status !== undefined && { status: filters.status }),
      },
      include: { room: true },
      orderBy: { startTime: 'asc' },
    });
    return bookings.map(booking => ({ ...booking, canManage: booking.status === 'CONFIRMED' && this.canManage(booking, actor) }));
  }
  async findOne(id: number, actor: BookingActor) {
    const booking = await this.prisma.booking.findUnique({
      where: { id },
      include: { room: true },
    });

    if (!booking) throw new NotFoundException('Booking not found');
    return { ...booking, canManage: booking.status === 'CONFIRMED' && this.canManage(booking, actor) };
  }
  async create(input: CreateBookingDto, actor: BookingActor) {
    const { start, end } = this.validateTimes(input.startTime, input.endTime);

    const room = await this.prisma.room.findUnique({
      where: { id: input.roomId },
    });
    if (!room) throw new NotFoundException('Room not found');
    if (!room.isActive) throw new BadRequestException('Room is inactive');
    if (input.attendeeCount > room.capacity)
      throw new BadRequestException('Room capacity exceeded');

    const overlap = await this.prisma.booking.findFirst({
      where: {
        roomId: input.roomId,
        status: 'CONFIRMED',
        startTime: { lt: end },
        endTime: { gt: start },
      },
    });
    if (overlap)
      throw new ConflictException('Room is already booked for this time');

    try {
      return await this.prisma.booking.create({
        data: {
          ...input, startTime: start, endTime: end,
          userId: actor.id, bookedByName: actor.name, bookedByEmail: actor.email,
        },
        include: { room: true },
      });
    } catch (error) {
      if (
        (error instanceof Prisma.PrismaClientKnownRequestError ||
          error instanceof Prisma.PrismaClientUnknownRequestError) &&
        error.message.includes('Booking_no_confirmed_overlap')
      ) {
        throw new ConflictException('Room is already booked for this time');
      }
      throw error;
    }
  }

  async cancel(id: number, actor: BookingActor) {
    const result = await this.prisma.booking.updateMany({
      where: { id, status: 'CONFIRMED', ...(actor.role !== 'ADMIN' && { userId: actor.id }) },
      data: { status: 'CANCELLED' },
    });

    if (result.count === 0) {
      const booking = await this.prisma.booking.findUnique({ where: { id } });
      if (!booking) throw new NotFoundException('Booking not found');
      this.assertOwner(booking, actor);
      throw new BadRequestException('Booking is already cancelled');
    }

    return this.prisma.booking.findUniqueOrThrow({
      where: { id },
      include: { room: true },
    });
  }
  private validateTimes(startValue: string, endValue: string) {
    const start = new Date(startValue);
    const end = new Date(endValue);
    const startMs = start.getTime();
    const endMs = end.getTime();

    if (
      !Number.isFinite(startMs) ||
      !Number.isFinite(endMs) ||
      endMs - startMs < 30 * 60 * 1000
    ) {
      throw new BadRequestException('Booking must last at least 30 minutes');
    }

    const offset = 8 * 60 * 60 * 1000;
    const officeStart = new Date(startMs + offset);
    const officeEnd = new Date(endMs + offset);
    const startDate = officeStart.toISOString().slice(0, 10);
    const endDate = officeEnd.toISOString().slice(0, 10);
    const startTime =
      officeStart.getUTCHours() * 3600000 +
      officeStart.getUTCMinutes() * 60000 +
      officeStart.getUTCSeconds() * 1000 +
      officeStart.getUTCMilliseconds();
    const endTime =
      officeEnd.getUTCHours() * 3600000 +
      officeEnd.getUTCMinutes() * 60000 +
      officeEnd.getUTCSeconds() * 1000 +
      officeEnd.getUTCMilliseconds();

    if (
      startDate !== endDate ||
      startTime < 8 * 3600000 ||
      endTime > 17 * 3600000
    ) {
      throw new BadRequestException(
        'Booking must be on the same day between 08:00 and 17:00 Malaysia time',
      );
    }

    return { start, end };
  }
  async update(id: number, input: UpdateBookingDto, actor: BookingActor) {
    if (Object.values(input).some((value) => value === null)) {
      throw new BadRequestException('Fields cannot be null');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Booking" WHERE "id" = ${id} FOR UPDATE`;
        const existing = await tx.booking.findUnique({ where: { id } });
        if (!existing) throw new NotFoundException('Booking not found');
        this.assertOwner(existing, actor);
        if (existing.status === 'CANCELLED') {
          throw new BadRequestException('Cancelled bookings cannot be edited');
        }

        const roomId = input.roomId ?? existing.roomId;
        const attendeeCount = input.attendeeCount ?? existing.attendeeCount;
        const { start, end } = this.validateTimes(
          input.startTime ?? existing.startTime.toISOString(),
          input.endTime ?? existing.endTime.toISOString(),
        );

        const room = await tx.room.findUnique({ where: { id: roomId } });
        if (!room) throw new NotFoundException('Room not found');
        if (!room.isActive) throw new BadRequestException('Room is inactive');
        if (attendeeCount > room.capacity)
          throw new BadRequestException('Room capacity exceeded');

        const overlap = await tx.booking.findFirst({
          where: {
            id: { not: id },
            roomId,
            status: 'CONFIRMED',
            startTime: { lt: end },
            endTime: { gt: start },
          },
        });
        if (overlap)
          throw new ConflictException('Room is already booked for this time');

        return tx.booking.update({
          where: { id },
          data: {
            ...input,
            userId: existing.userId,
            bookedByName: existing.bookedByName,
            bookedByEmail: existing.bookedByEmail,
            roomId,
            attendeeCount,
            startTime: start,
            endTime: end,
          },
          include: { room: true },
        });
      });
    } catch (error) {
      if (
        (error instanceof Prisma.PrismaClientKnownRequestError ||
          error instanceof Prisma.PrismaClientUnknownRequestError) &&
        error.message.includes('Booking_no_confirmed_overlap')
      ) {
        throw new ConflictException('Room is already booked for this time');
      }
      throw error;
    }
  }
}
