import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateBookingDto } from './create-booking.dto.js';

describe('CreateBookingDto: timestamp format', () => {
  const valid = {
    roomId: 1,
    bookedByName: 'Ali',
    bookedByEmail: 'ali@example.com',
    title: 'Mesyuarat',
    attendeeCount: 2,
    startTime: '2030-01-02T09:00:00.123+08:00',
    endTime: '2030-01-02T10:00:00Z',
  };

  it('accepts a literal dot for fractional seconds', async () => {
    const dto = plainToInstance(CreateBookingDto, valid);
    expect(await validate(dto)).toHaveLength(0);
  });

  it.each(['startTime', 'endTime'] as const)(
    'rejects a non-dot fractional separator in %s',
    async (field) => {
      const dto = plainToInstance(CreateBookingDto, {
        ...valid,
        [field]: '2030-01-02T09:00:00X123+08:00',
      });
      const errors = await validate(dto);
      expect(
        errors.find((error) => error.property === field)?.constraints,
      ).toHaveProperty('matches');
    },
  );
});
