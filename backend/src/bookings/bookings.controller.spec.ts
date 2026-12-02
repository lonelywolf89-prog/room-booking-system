import type { AuthenticatedRequest } from '../auth/auth.guards.js';
import { Test } from '@nestjs/testing';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { BrowserOriginGuard, PasswordChangedGuard, SessionGuard } from '../auth/auth.guards.js';
import { GUARDS_METADATA } from '@nestjs/common/constants';

describe('BookingsController', () => {
  it('passes filters to the service and returns its bookings', async () => {
    const bookings = [{ id: 1, title: 'Mesyuarat Contoh' }];
    const findAll = vi.fn().mockResolvedValue(bookings);
    const module = await Test.createTestingModule({
      controllers: [BookingsController],
      providers: [{ provide: BookingsService, useValue: { findAll } }],
    }).overrideGuard(SessionGuard).useValue({ canActivate: () => true }).compile();

    const controller = module.get(BookingsController);
    const filters = { floor: 9 };
    await expect(controller.findAll(filters, { user: { id: 1, role: 'ADMIN' } } as AuthenticatedRequest)).resolves.toEqual(bookings);
    expect(findAll).toHaveBeenCalledWith(filters, { id: 1, role: 'ADMIN' });
  });

  it('requires a session and permanent password for all booking endpoints', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, BookingsController)).toEqual([SessionGuard, PasswordChangedGuard]);
    for (const action of ['create', 'update', 'cancel'] as const) {
      expect(Reflect.getMetadata(GUARDS_METADATA, BookingsController.prototype[action])).toEqual([BrowserOriginGuard]);
    }
  });
});
