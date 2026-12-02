export interface DisplayBooking {
  id: number;
  title: string;
  bookedByName: string;
  startTime: string;
  endTime: string;
}

export interface DisplayRoom {
  id: number;
  floor: number;
  name: string;
  capacity: number;
  bookings: DisplayBooking[];
}

export interface TodayAvailability {
  date: string;
  generatedAt: string;
  opensAt: string;
  closesAt: string;
  rooms: DisplayRoom[];
}

export function roomAvailability(room: DisplayRoom, now: number, opensAt: string, closesAt: string, reliable: boolean) {
  const bookings = [...room.bookings].sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
  const current = reliable ? bookings.find(booking => Date.parse(booking.startTime) <= now && now < Date.parse(booking.endTime)) : undefined;
  const upcoming = reliable ? bookings.filter(booking => Date.parse(booking.startTime) > now) : [];
  const status = !reliable ? 'unknown' : now < Date.parse(opensAt) || now >= Date.parse(closesAt)
    ? 'closed' : current ? 'occupied' : 'available';
  return { ...room, current, upcoming, status, availableUntil: upcoming[0]?.startTime ?? closesAt };
}
