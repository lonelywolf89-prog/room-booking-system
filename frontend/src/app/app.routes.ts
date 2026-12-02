import { Routes } from '@angular/router';
import { RoomExplorer } from './features/room-booking/components/room-explorer/room-explorer';
import { BookingSchedule } from './features/room-booking/components/booking-schedule/booking-schedule';
import { BookingForm } from './features/room-booking/components/booking-form/booking-form';
import { RoomCalendar } from './features/room-booking/components/room-calendar/room-calendar';
import { Login } from './features/auth/login/login';
import { adminGuard } from './features/auth/admin.guard';
import { Users } from './features/admin/users/users';
import { ChangePassword } from './features/auth/change-password/change-password';
import { bookingAccessGuard, signedInGuard } from './features/auth/session.guard';
import { AvailabilityBoard } from './features/room-booking/components/availability-board/availability-board';

export const routes: Routes = [
  { path: '', component: AvailabilityBoard },
  { path: 'rooms', component: RoomExplorer, canActivate: [bookingAccessGuard] },
  { path: 'login', component: Login },
  { path: 'change-password', component: ChangePassword, canActivate: [signedInGuard] },
  { path: 'admin/users', component: Users, canActivate: [adminGuard] },
  { path: 'calendar', component: RoomCalendar, canActivate: [bookingAccessGuard] },
  { path: 'bookings/new', component: BookingForm, canActivate: [bookingAccessGuard] },
  { path: 'bookings/:id/edit', component: BookingForm, canActivate: [bookingAccessGuard] },
  { path: 'bookings', component: BookingSchedule, canActivate: [bookingAccessGuard] },
];
