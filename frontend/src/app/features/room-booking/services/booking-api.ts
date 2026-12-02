import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Booking, BookingStatus, CreateBooking } from '../models/booking';

@Injectable({ providedIn: 'root' })
export class BookingApi {
  private readonly http = inject(HttpClient);
  private readonly url = 'http://localhost:3000/bookings';

  getBooking(id: number): Observable<Booking> {
    return this.http.get<Booking>(`${this.url}/${id}`);
  }
  getBookings(date?: string, floor?: number, status?: BookingStatus): Observable<Booking[]> {
    let params = new HttpParams();
    if (date) params = params.set('date', date);
    if (floor !== undefined) params = params.set('floor', floor);
    if (status) params = params.set('status', status);
    return this.http.get<Booking[]>(this.url, { params });
  }
  cancelBooking(id: number): Observable<Booking> {
    return this.http.patch<Booking>(`${this.url}/${id}/cancel`, {});
  }
  createBooking(booking: CreateBooking): Observable<Booking> {
    return this.http.post<Booking>(this.url, booking);
  }
  updateBooking(id: number, booking: Partial<CreateBooking>): Observable<Booking> {
    return this.http.patch<Booking>(`${this.url}/${id}`, booking);
  }
}
