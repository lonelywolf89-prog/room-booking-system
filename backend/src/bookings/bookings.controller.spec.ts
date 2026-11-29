import { Test } from '@nestjs/testing';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';

describe('BookingsController', () => {
  it('passes filters to the service and returns its bookings', async () => {
    const bookings = [{ id: 1, title: 'Mesyuarat Contoh' }];
    const findAll = vi.fn().mockResolvedValue(bookings);
    const module = await Test.createTestingModule({
      controllers: [BookingsController],
      providers: [{ provide: BookingsService, useValue: { findAll } }],
    }).compile();

    const controller = module.get(BookingsController);
    const filters = { floor: 9 };
    await expect(controller.findAll(filters)).resolves.toEqual(bookings);
    expect(findAll).toHaveBeenCalledWith(filters);
  });
});
