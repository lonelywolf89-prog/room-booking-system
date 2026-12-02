import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { RoomsService } from './rooms.service.js';

describe('RoomsService', () => {
  it('applies combined room filters', async () => {
    const rooms = [{ id: 1, name: 'Bilik Contoh' }];
    const findMany = vi.fn().mockResolvedValue(rooms);
    const module = await Test.createTestingModule({
      providers: [
        RoomsService,
        { provide: PrismaService, useValue: { room: { findMany } } },
      ],
    }).compile();

    const service = module.get(RoomsService);
    await expect(
      service.findAll({ floor: 8, minCapacity: 10, facility: 'PROJECTOR' }),
    ).resolves.toEqual(rooms);
    expect(findMany).toHaveBeenCalledWith({
      where: {
        isActive: true,
        floor: 8,
        capacity: { gte: 10 },
        facilities: { some: { facility: { code: 'PROJECTOR' } } },
      },
      include: { facilities: { include: { facility: true } } },
      orderBy: [{ floor: 'asc' }, { name: 'asc' }],
    });
  });
  it('returns a room with facilities and upcoming confirmed bookings', async () => {
    const room = { id: 1, name: 'Bilik Contoh', bookings: [] };
    const findUnique = vi.fn().mockResolvedValue(room);
    const module = await Test.createTestingModule({
      providers: [
        RoomsService,
        { provide: PrismaService, useValue: { room: { findUnique } } },
      ],
    }).compile();

    const service = module.get(RoomsService);
    await expect(service.findOne(1)).resolves.toEqual(room);
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      include: {
        facilities: { include: { facility: true } },
        bookings: {
          where: { status: 'CONFIRMED', startTime: { gte: expect.any(Date) } },
          select: { id: true, title: true, bookedByName: true, startTime: true, endTime: true },
          orderBy: { startTime: 'asc' },
        },
      },
    });
  });

  it('returns a not-found error when the room does not exist', async () => {
    const module = await Test.createTestingModule({
      providers: [
        RoomsService,
        {
          provide: PrismaService,
          useValue: { room: { findUnique: vi.fn().mockResolvedValue(null) } },
        },
      ],
    }).compile();

    const service = module.get(RoomsService);
    await expect(service.findOne(999999)).rejects.toMatchObject({
      status: 404,
    });
  });
});
