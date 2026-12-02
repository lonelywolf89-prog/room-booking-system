import { DatePipe } from '@angular/common';
import { Component, inject, signal, type OnDestroy, type OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { Booking, BookingStatus } from '../../models/booking';
import { BookingApi } from '../../services/booking-api';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-booking-schedule',
  imports: [DatePipe, FormsModule, RouterLink],
  templateUrl: './booking-schedule.html',
  styleUrl: './booking-schedule.css',
})
export class BookingSchedule implements OnInit, OnDestroy {
  private readonly bookingApi = inject(BookingApi);
  private request?: Subscription;
  private cancelRequest?: Subscription;

  protected readonly bookings = signal<Booking[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly cancelError = signal('');
  protected readonly cancellingId = signal<number | null>(null);
  protected date = '';
  protected floor: number | null = null;
  protected status: BookingStatus | '' = '';

  ngOnInit(): void {
    this.loadBookings();
  }

  ngOnDestroy(): void {
    this.request?.unsubscribe();
    this.cancelRequest?.unsubscribe();
  }

  protected loadBookings(): void {
    this.request?.unsubscribe();
    this.error.set('');
    this.loading.set(true);
    this.request = this.bookingApi
      .getBookings(this.date || undefined, this.floor ?? undefined, this.status || undefined)
      .subscribe({
        next: (bookings) => {
          this.bookings.set(bookings);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          console.error('Gagal mendapatkan tempahan:', error);
          this.bookings.set([]);
          this.loading.set(false);
          this.error.set('Tidak dapat memuatkan tempahan. Pastikan backend sedang berjalan.');
        },
      });
  }
  protected cancelBooking(booking: Booking): void {
    if (!booking.canManage || booking.status !== 'CONFIRMED') return;
    if (this.cancellingId() !== null) return;
    if (!window.confirm(`Batalkan tempahan "${booking.title}"?`)) return;

    this.cancelError.set('');
    this.cancellingId.set(booking.id);
    this.cancelRequest = this.bookingApi.cancelBooking(booking.id).subscribe({
      next: () => {
        this.cancellingId.set(null);
        this.loadBookings();
      },
      error: (error: unknown) => {
        console.error('Gagal membatalkan tempahan:', error);
        this.cancellingId.set(null);
        this.cancelError.set('Tempahan tidak dapat dibatalkan. Sila cuba lagi.');
      },
    });
  }
}
