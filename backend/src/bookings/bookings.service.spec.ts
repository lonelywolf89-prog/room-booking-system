import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { BookingsService } from './bookings.service.js';

const actor = { id: 1, username: 'admin', name: 'Admin', email: 'admin@example.com', role: 'ADMIN' as const, mustChangePassword: false };

describe('BookingsService', () => {
  it('returns a booking by id', async () => {
    const booking = { id: 12, title: 'Ujian', room: { id: 1 } };
    const findUnique = vi.fn().mockResolvedValue(booking);
    const module = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: PrismaService, useValue: { booking: { findUnique } } },
      ],
    }).compile();

    const service = module.get(BookingsService);
    await expect(service.findOne(12, actor)).resolves.toEqual({ ...booking, canManage: false });
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 12 },
      include: { room: true },
    });
  });

  it('returns 404 when a booking does not exist', async () => {
    const findUnique = vi.fn().mockResolvedValue(null);
    const module = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: PrismaService, useValue: { booking: { findUnique } } },
      ],
    }).compile();

    const service = module.get(BookingsService);
    await expect(service.findOne(999, actor)).rejects.toMatchObject({ status: 404 });
  });
  it('applies filters using Malaysian calendar-day boundaries', async () => {
    const bookings = [{ id: 1, title: 'Mesyuarat Contoh' }];
    const findMany = vi.fn().mockResolvedValue(bookings);
    const module = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: PrismaService, useValue: { booking: { findMany } } },
      ],
    }).compile();

    const service = module.get(BookingsService);
    const filters = {
      date: '2026-11-25',
      floor: 9,
      roomId: 1,
      status: 'CONFIRMED' as const,
    };
    await expect(service.findAll(filters, actor)).resolves.toEqual(bookings.map(booking => ({ ...booking, canManage: false })));
    expect(findMany).toHaveBeenCalledWith({
      where: {
        startTime: {
          gte: new Date('2026-11-24T16:00:00Z'),
          lt: new Date('2026-11-25T16:00:00Z'),
        },
        room: { floor: 9 },
        roomId: 1,
        status: 'CONFIRMED',
      },
      include: { room: true },
      orderBy: { startTime: 'asc' },
    });
  });
});

describe('BookingsService.create — time rules', () => {
  const room = { id: 1, capacity: 10, isActive: true };
  const input = {
    roomId: 1,
    bookedByName: 'Ali',
    bookedByEmail: 'ali@example.com',
    title: 'Mesyuarat',
    attendeeCount: 2,
    startTime: '2030-01-02T09:00:00+08:00',
    endTime: '2030-01-02T10:00:00+08:00',
  };

  it.each([
    [
      'before office hours',
      '2030-01-02T07:30:00+08:00',
      '2030-01-02T08:30:00+08:00',
    ],
    [
      'after office hours',
      '2030-01-02T16:30:00+08:00',
      '2030-01-02T17:01:00+08:00',
    ],
    [
      'less than 30 minutes',
      '2030-01-02T09:00:00+08:00',
      '2030-01-02T09:29:00+08:00',
    ],
    [
      'different days',
      '2030-01-02T16:30:00+08:00',
      '2030-01-03T08:30:00+08:00',
    ],
  ])('rejects %s', async (_label, startTime, endTime) => {
    const module = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: PrismaService,
          useValue: { room: { findUnique: vi.fn().mockResolvedValue(room) } },
        },
      ],
    }).compile();
    const service = module.get(BookingsService);
    await expect(
      service.create({ ...input, startTime, endTime }, actor),
    ).rejects.toMatchObject({ status: 400 });
  });
});

describe('BookingsService.create — room rules', () => {
  const input = {
    roomId: 1,
    bookedByName: 'Ali',
    bookedByEmail: 'ali@example.com',
    title: 'Mesyuarat',
    attendeeCount: 2,
    startTime: '2030-01-02T09:00:00+08:00',
    endTime: '2030-01-02T09:30:00+08:00',
  };

  it('rejects bookings exceeding room capacity', async () => {
    const module = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: PrismaService,
          useValue: {
            room: {
              findUnique: vi
                .fn()
                .mockResolvedValue({ capacity: 1, isActive: true }),
            },
          },
        },
      ],
    }).compile();
    await expect(
      module.get(BookingsService).create(input, actor),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('rejects an overlapping confirmed booking', async () => {
    const module = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: PrismaService,
          useValue: {
            room: {
              findUnique: vi
                .fn()
                .mockResolvedValue({ capacity: 10, isActive: true }),
            },
            booking: { findFirst: vi.fn().mockResolvedValue({ id: 2 }) },
          },
        },
      ],
    }).compile();
    await expect(
      module.get(BookingsService).create(input, actor),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('creates a valid 30-minute booking', async () => {
    const create = vi.fn().mockResolvedValue({ id: 3 });
    const module = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: PrismaService,
          useValue: {
            room: {
              findUnique: vi
                .fn()
                .mockResolvedValue({ capacity: 10, isActive: true }),
            },
            booking: { findFirst: vi.fn().mockResolvedValue(null), create },
          },
        },
      ],
    }).compile();
    await expect(module.get(BookingsService).create(input, actor)).resolves.toEqual({
      id: 3,
    });
    expect(create).toHaveBeenCalledOnce();
  });

  describe('BookingsService.cancel', () => {
    it('cancels a confirmed booking and returns it', async () => {
      const updateMany = vi.fn().mockResolvedValue({ count: 1 });
      const findUniqueOrThrow = vi
        .fn()
        .mockResolvedValue({ id: 1, status: 'CANCELLED' });
      const module = await Test.createTestingModule({
        providers: [
          BookingsService,
          {
            provide: PrismaService,
            useValue: { booking: { updateMany, findUniqueOrThrow } },
          },
        ],
      }).compile();

      await expect(
        module.get(BookingsService).cancel(1, actor),
      ).resolves.toMatchObject({ status: 'CANCELLED' });
      expect(updateMany).toHaveBeenCalledWith({
        where: { id: 1, status: 'CONFIRMED' },
        data: { status: 'CANCELLED' },
      });
    });

    it('returns 400 for an already cancelled booking', async () => {
      const module = await Test.createTestingModule({
        providers: [
          BookingsService,
          {
            provide: PrismaService,
            useValue: {
              booking: {
                updateMany: vi.fn().mockResolvedValue({ count: 0 }),
                findUnique: vi
                  .fn()
                  .mockResolvedValue({ id: 1, status: 'CANCELLED' }),
              },
            },
          },
        ],
      }).compile();

      await expect(module.get(BookingsService).cancel(1, actor)).rejects.toMatchObject(
        { status: 400 },
      );
    });

    it('returns 404 for a missing booking', async () => {
      const module = await Test.createTestingModule({
        providers: [
          BookingsService,
          {
            provide: PrismaService,
            useValue: {
              booking: {
                updateMany: vi.fn().mockResolvedValue({ count: 0 }),
                findUnique: vi.fn().mockResolvedValue(null),
              },
            },
          },
        ],
      }).compile();

      await expect(
        module.get(BookingsService).cancel(999999, actor),
      ).rejects.toMatchObject({ status: 404 });
    });
  });
  describe('BookingsService.update', () => {
    it('excludes the current booking when checking overlap', async () => {
      const existing = {
        id: 8,
        roomId: 1,
        attendeeCount: 2,
        status: 'CONFIRMED',
        startTime: new Date('2030-01-02T01:00:00Z'),
        endTime: new Date('2030-01-02T01:30:00Z'),
      };
      const findFirst = vi.fn().mockResolvedValue(null);
      const update = vi
        .fn()
        .mockResolvedValue({ ...existing, title: 'Tajuk baharu' });
      const tx = {
        $queryRaw: vi.fn().mockResolvedValue([]),
        room: {
          findUnique: vi
            .fn()
            .mockResolvedValue({ capacity: 20, isActive: true }),
        },
        booking: {
          findUnique: vi.fn().mockResolvedValue(existing),
          findFirst,
          update,
        },
      };
      const transaction = vi.fn(
        async (callback: (client: typeof tx) => Promise<unknown>) =>
          callback(tx),
      );
      const module = await Test.createTestingModule({
        providers: [
          BookingsService,
          { provide: PrismaService, useValue: { $transaction: transaction } },
        ],
      }).compile();

      await expect(
        module.get(BookingsService).update(8, { title: 'Tajuk baharu' }, actor),
      ).resolves.toMatchObject({ title: 'Tajuk baharu' });
      expect(findFirst).toHaveBeenCalledWith({
        where: {
          id: { not: 8 },
          roomId: 1,
          status: 'CONFIRMED',
          startTime: { lt: existing.endTime },
          endTime: { gt: existing.startTime },
        },
      });
    });

    it('rejects editing a cancelled booking', async () => {
      const tx = {
        $queryRaw: vi.fn().mockResolvedValue([]),
        booking: {
          findUnique: vi.fn().mockResolvedValue({ id: 9, status: 'CANCELLED' }),
        },
      };
      const transaction = vi.fn(
        async (callback: (client: typeof tx) => Promise<unknown>) =>
          callback(tx),
      );
      const module = await Test.createTestingModule({
        providers: [
          BookingsService,
          { provide: PrismaService, useValue: { $transaction: transaction } },
        ],
      }).compile();

      await expect(
        module.get(BookingsService).update(9, { title: 'Tidak dibenarkan' }, actor),
      ).rejects.toMatchObject({ status: 400 });
    });
  });
});
