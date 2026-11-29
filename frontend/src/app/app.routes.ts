import { Routes } from '@angular/router';
import { RoomExplorer } from './features/room-booking/components/room-explorer/room-explorer';
import { BookingSchedule } from './features/room-booking/components/booking-schedule/booking-schedule';
import { BookingForm } from './features/room-booking/components/booking-form/booking-form';

export const routes: Routes = [
  { path: '', component: RoomExplorer },
  { path: 'bookings/new', component: BookingForm },
  { path: 'bookings/:id/edit', component: BookingForm },
  { path: 'bookings', component: BookingSchedule },
];
