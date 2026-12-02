import { roomAvailability, type DisplayRoom } from './availability';

describe('room display status', () => {
  const opens = '2026-12-01T00:00:00Z';
  const closes = '2026-12-01T09:00:00Z';
  const room: DisplayRoom = { id: 1, floor: 8, name: 'Room', capacity: 6, bookings: [
    { id: 1, title: 'First', bookedByName: 'Ali', startTime: '2026-12-01T01:00:00Z', endTime: '2026-12-01T02:00:00Z' },
    { id: 2, title: 'Next', bookedByName: 'Siti', startTime: '2026-12-01T02:00:00Z', endTime: '2026-12-01T03:00:00Z' },
  ] };

  it.each([
    ['2026-11-30T23:59:59Z', 'closed'],
    ['2026-12-01T00:00:00Z', 'available'],
    ['2026-12-01T01:00:00Z', 'occupied'],
    ['2026-12-01T03:00:00Z', 'available'],
    ['2026-12-01T09:00:00Z', 'closed'],
  ])('shows %s as %s', (time, status) => {
    expect(roomAvailability(room, Date.parse(time), opens, closes, true).status).toBe(status);
  });

  it('switches between back-to-back meetings at the exact boundary', () => {
    const state = roomAvailability(room, Date.parse('2026-12-01T02:00:00Z'), opens, closes, true);
    expect(state.current?.id).toBe(2);
    expect(state.upcoming).toHaveLength(0);
  });

  it('reports the next start as available-until and does not claim stale rooms are free', () => {
    expect(roomAvailability(room, Date.parse(opens), opens, closes, true).availableUntil).toBe(room.bookings[0].startTime);
    const stale = roomAvailability(room, Date.parse(opens), opens, closes, false);
    expect(stale.status).toBe('unknown');
    expect(stale.current).toBeUndefined();
    expect(stale.upcoming).toHaveLength(0);
  });
});
