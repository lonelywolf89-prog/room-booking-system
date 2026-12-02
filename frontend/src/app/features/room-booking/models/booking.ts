import { Room } from './room';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface Booking {
  canManage?: boolean;
  userId?: number | null;
  id: number;
  roomId: number;
  bookedByName: string;
  bookedByEmail: string;
  department: string | null;
  title: string;
  attendeeCount: number;
  startTime: string;
  endTime: string;
  status: BookingStatus;
  notes: string | null;
  room: Omit<Room, 'facilities'>;
}
export interface CreateBooking {
  roomId: number;
  bookedByName: string;
  bookedByEmail: string;
  department?: string;
  title: string;
  attendeeCount: number;
  startTime: string;
  endTime: string;
  notes?: string;
}
