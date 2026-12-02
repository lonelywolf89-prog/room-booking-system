import { Component, computed, inject, signal, type OnInit, type OnDestroy } from '@angular/core';
import { DatePipe, formatDate } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { BookingApi } from '../../services/booking-api';
import { Booking } from '../../models/booking';

interface CalendarDay {
  date: string;
  day: number;
}

@Component({
  selector: 'app-room-calendar',
  imports: [FormsModule, DatePipe],
  templateUrl: './room-calendar.html',
  styleUrl: './room-calendar.css',
})
export class RoomCalendar implements OnInit, OnDestroy {
  private readonly bookingApi = inject(BookingApi);
  private request?: Subscription;
  private readonly bookings = signal<Booking[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  // The existing endpoint returns all dates; group the displayed month locally.
  protected readonly bookingsByDate = computed(() => {
    const grouped = new Map<string, { bookings: Booking[]; confirmed: number; cancelled: number }>();
    for (const booking of this.bookings()) {
      const date = formatDate(booking.startTime, 'yyyy-MM-dd', 'en-US', '+0800');
      if (!date.startsWith(this.displayedMonth() + '-')) continue;
      const group = grouped.get(date) ?? { bookings: [], confirmed: 0, cancelled: 0 };
      group.bookings.push(booking);
      if (booking.status === 'CONFIRMED') group.confirmed++;
      if (booking.status === 'CANCELLED') group.cancelled++;
      grouped.set(date, group);
    }
    for (const group of grouped.values()) {
      group.bookings.sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
    }
    return grouped;
  });

  protected readonly selectedBookings = computed(() =>
    this.bookingsByDate().get(this.selectedDate() ?? '')?.bookings ?? [],
  );

  ngOnInit(): void {
    this.loadBookings();
  }

  protected loadBookings(): void {
    this.request?.unsubscribe();
    this.bookings.set([]);
    this.error.set('');
    this.loading.set(true);
    this.request = this.bookingApi.getBookings(undefined, this.floor ?? undefined).subscribe({
      next: (bookings) => {
        this.bookings.set(bookings);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Tidak dapat memuatkan tempahan. Pastikan backend sedang berjalan dan cuba lagi.');
        this.loading.set(false);
      },
    });
  }

  ngOnDestroy(): void {
    this.request?.unsubscribe();
  }
  private malaysiaToday(): string {
    return formatDate(new Date(), 'yyyy-MM-dd', 'en-US', '+0800');
  }

  protected readonly today = signal(this.malaysiaToday());
  protected readonly displayedMonth = signal(this.today().slice(0, 7));
  protected readonly selectedDate = signal<string | null>(this.today());
  protected floor: number | null = null;
  protected readonly weekdays = ['Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu', 'Ahad'];
  private readonly months = [
    'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
    'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
  ];

  protected readonly monthLabel = computed(() => {
    const [year, month] = this.displayedMonth().split('-').map(Number);
    return `${this.months[month - 1]} ${year}`;
  });

  protected readonly weeks = computed(() => {
    const [year, month] = this.displayedMonth().split('-').map(Number);
    // JavaScript uses Sunday = 0; this calendar starts on Monday.
    const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const cells: (CalendarDay | null)[] = Array.from({ length: 42 }, (_, index) => {
      const day = index - offset + 1;
      return day >= 1 && day <= daysInMonth
        ? { date: `${this.displayedMonth()}-${String(day).padStart(2, '0')}`, day }
        : null;
    });
    return Array.from({ length: 6 }, (_, index) => cells.slice(index * 7, index * 7 + 7));
  });

  protected changeMonth(direction: number): void {
    const [year, month] = this.displayedMonth().split('-').map(Number);
    const next = new Date(Date.UTC(year, month - 1 + direction, 1));
    this.displayedMonth.set(formatDate(next, 'yyyy-MM', 'en-US', '+0000'));
    this.selectedDate.set(null);
  }

  protected goToToday(): void {
    const today = this.malaysiaToday();
    this.today.set(today);
    this.displayedMonth.set(today.slice(0, 7));
    this.selectedDate.set(today);
  }
}
