import { BookingsService } from './bookings.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateBookingDto } from './dto/create-booking.dto.js';

describe('booking ownership', () => {
  const owner = { id: 2, username: 'owner', name: 'Owner', email: 'owner@example.com', role: 'USER' as const, mustChangePassword: false };
  const other = { ...owner, id: 3 };
  const admin = { ...owner, id: 1, role: 'ADMIN' as const };
  const booking = { id: 10, userId: 2, roomId: 1, status: 'CONFIRMED', bookedByName: 'Owner', bookedByEmail: 'owner@example.com', attendeeCount: 2, startTime: new Date('2030-01-02T01:00:00Z'), endTime: new Date('2030-01-02T02:00:00Z') };
  const input = { roomId: 1, title: 'Meeting', bookedByName: 'Spoofed name', bookedByEmail: 'spoofed@example.com', attendeeCount: 2, startTime: '2030-01-02T09:00:00+08:00', endTime: '2030-01-02T10:00:00+08:00' };

  function setup(record = booking) {
    const db = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      $transaction: vi.fn(),
      room: { findUnique: vi.fn().mockResolvedValue({ id: 1, capacity: 10, isActive: true }) },
      booking: {
        findMany: vi.fn().mockResolvedValue([record]),
        findUnique: vi.fn().mockResolvedValue(record),
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue(record),
        update: vi.fn().mockResolvedValue(record),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue({ ...record, status: 'CANCELLED' }),
      },
    };
    db.$transaction.mockImplementation((run: (tx: typeof db) => unknown) => run(db));
    return { db, service: new BookingsService(db as unknown as PrismaService) };
  }

  it('takes ownership and organiser details from the session, not the submitted form', async () => {
    const { db, service } = setup();
    await service.create(input, owner);
    expect(db.booking.create.mock.calls[0][0].data).toMatchObject({ userId: 2, bookedByName: 'Owner', bookedByEmail: 'owner@example.com' });
  });

  it('does not accept a userId in the request DTO', async () => {
    const errors = await validate(plainToInstance(CreateBookingDto, { ...input, userId: 99 }), { whitelist: true, forbidNonWhitelisted: true });
    expect(errors.map(error => error.property)).toContain('userId');
  });

  it('shows manage controls only for the owner and admins', async () => {
    const { service } = setup();
    expect((await service.findAll({}, owner))[0].canManage).toBe(true);
    expect((await service.findAll({}, other))[0].canManage).toBe(false);
    expect((await service.findAll({}, admin))[0].canManage).toBe(true);
    expect((await service.findOne(10, other)).canManage).toBe(false);
  });

  it('rejects editing another user booking before any database write', async () => {
    const { db, service } = setup();
    await expect(service.update(10, { title: 'Changed' }, other)).rejects.toMatchObject({ status: 403 });
    expect(db.booking.update).not.toHaveBeenCalled();
  });

  it.each([owner, admin])('allows owner or admin %j to edit while preserving ownership', async actor => {
    const { db, service } = setup();
    await service.update(10, { title: 'Changed', bookedByName: 'Different name', bookedByEmail: 'other@example.com' }, actor);
    expect(db.booking.update.mock.calls[0][0].data).toMatchObject({ userId: 2, bookedByName: 'Owner', bookedByEmail: 'owner@example.com' });
  });

  it('enforces ownership in the cancellation update itself', async () => {
    const { db, service } = setup();
    db.booking.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.cancel(10, other)).rejects.toMatchObject({ status: 403 });
    expect(db.booking.updateMany).toHaveBeenCalledWith({ where: { id: 10, status: 'CONFIRMED', userId: 3 }, data: { status: 'CANCELLED' } });
  });

  it.each([owner, admin])('allows cancellation by owner or admin %j', async actor => {
    const { db, service } = setup();
    await expect(service.cancel(10, actor)).resolves.toMatchObject({ status: 'CANCELLED' });
    expect(db.booking.updateMany.mock.calls[0][0].where).toEqual({ id: 10, status: 'CONFIRMED', ...(actor.role === 'USER' && { userId: actor.id }) });
  });

  it('allows only admins to manage legacy bookings with no owner', async () => {
    const { db, service } = setup({ ...booking, userId: null } as unknown as typeof booking);
    await expect(service.update(10, { title: 'Changed' }, owner)).rejects.toMatchObject({ status: 403 });
    await service.update(10, { title: 'Changed' }, admin);
    expect(db.booking.update).toHaveBeenCalledOnce();
  });
});
