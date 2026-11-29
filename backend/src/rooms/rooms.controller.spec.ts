import { Test } from '@nestjs/testing';
import { RoomsController } from './rooms.controller.js';
import { RoomsService } from './rooms.service.js';

describe('RoomsController', () => {
  it('passes filters to the service and returns its rooms', async () => {
    const rooms = [{ id: 1, name: 'Bilik Contoh' }];
    const findAll = vi.fn().mockResolvedValue(rooms);
    const module = await Test.createTestingModule({
      controllers: [RoomsController],
      providers: [{ provide: RoomsService, useValue: { findAll } }],
    }).compile();

    const controller = module.get(RoomsController);
    const filters = { floor: 8 };
    await expect(controller.findAll(filters)).resolves.toEqual(rooms);
    expect(findAll).toHaveBeenCalledWith(filters);
  });
});
