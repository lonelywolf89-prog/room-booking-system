import { RoomsService } from './rooms.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AvailabilityFilterDto } from './dto/availability-filter.dto.js';

describe('public today availability', () => {
  afterEach(() => vi.useRealTimers());

  it('uses the Malaysia calendar day at a UTC date boundary and selects only public fields', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-30T17:30:00Z'));
    const rooms = [{ id: 1, floor: 8, name: 'Room', capacity: 6, bookings: [] }];
    const findMany = vi.fn().mockResolvedValue(rooms);
    const service = new RoomsService({ room: { findMany } } as unknown as PrismaService);
    const result = await service.todayAvailability(8);
    expect(result.date).toBe('2026-12-01');
    expect(result.opensAt).toBe('2026-12-01T00:00:00.000Z');
    expect(result.closesAt).toBe('2026-12-01T09:00:00.000Z');
    const query = findMany.mock.calls[0][0];
    expect(query.where).toEqual({ isActive: true, floor: 8 });
    expect(query.select.bookings.where).toEqual({
      status: 'CONFIRMED', startTime: { gte: new Date('2026-11-30T16:00:00Z'), lt: new Date('2026-12-01T16:00:00Z') },
    });
    expect(Object.keys(query.select.bookings.select).sort()).toEqual(['bookedByName', 'endTime', 'id', 'startTime', 'title']);
    expect(result.rooms).toEqual(rooms);
  });

  it('includes all active floors when no floor is specified', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    await new RoomsService({ room: { findMany } } as unknown as PrismaService).todayAvailability();
    expect(findMany.mock.calls[0][0].where).toEqual({ isActive: true });
  });

  it('rejects invalid floor filters', async () => {
    expect(await validate(plainToInstance(AvailabilityFilterDto, { floor: '8' }))).toHaveLength(0);
    for (const floor of ['7', '12', '8.5', 'invalid']) {
      expect(await validate(plainToInstance(AvailabilityFilterDto, { floor }))).not.toHaveLength(0);
    }
  });
});
