import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BookingApi } from './booking-api';

describe('BookingApi', () => {
  it('sends date, floor and status filters to the backend', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api = TestBed.inject(BookingApi);
    const http = TestBed.inject(HttpTestingController);
    let receivedCount = -1;

    api.getBookings('2030-01-02', 8, 'CONFIRMED').subscribe((bookings) => {
      receivedCount = bookings.length;
    });

    const request = http.expectOne(
      (req) =>
        req.url === 'http://localhost:3001/bookings' &&
        req.params.get('date') === '2030-01-02' &&
        req.params.get('floor') === '8' &&
        req.params.get('status') === 'CONFIRMED',
    );
    expect(request.request.method).toBe('GET');
    request.flush([]);
    expect(receivedCount).toBe(0);
    http.verify();
  });
  it('sends a cancellation request for the selected booking', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api = TestBed.inject(BookingApi);
    const http = TestBed.inject(HttpTestingController);
    let status = '';

    api.cancelBooking(9).subscribe((booking) => {
      status = booking.status;
    });

    const request = http.expectOne('http://localhost:3001/bookings/9/cancel');
    expect(request.request.method).toBe('PATCH');
    request.flush({ id: 9, status: 'CANCELLED' });
    expect(status).toBe('CANCELLED');
    http.verify();
  });
  it('requests a booking by id', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api = TestBed.inject(BookingApi);
    const http = TestBed.inject(HttpTestingController);
    let receivedTitle = '';

    api.getBooking(12).subscribe((booking) => {
      receivedTitle = booking.title;
    });

    const request = http.expectOne('http://localhost:3001/bookings/12');
    expect(request.request.method).toBe('GET');
    request.flush({ id: 12, title: 'Ujian' });
    expect(receivedTitle).toBe('Ujian');
    http.verify();
  });
  it('sends changes for the selected booking', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api = TestBed.inject(BookingApi);
    const http = TestBed.inject(HttpTestingController);
    let receivedTitle = '';

    api.updateBooking(12, { title: 'Tajuk baharu' }).subscribe((booking) => {
      receivedTitle = booking.title;
    });

    const request = http.expectOne('http://localhost:3001/bookings/12');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ title: 'Tajuk baharu' });
    request.flush({ id: 12, title: 'Tajuk baharu' });
    expect(receivedTitle).toBe('Tajuk baharu');
    http.verify();
  });
  it('sends a new booking to the backend', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api = TestBed.inject(BookingApi);
    const http = TestBed.inject(HttpTestingController);
    const booking = {
      roomId: 1,
      bookedByName: 'Ali',
      bookedByEmail: 'ali@example.com',
      title: 'Mesyuarat Contoh',
      attendeeCount: 2,
      startTime: '2031-02-02T09:00:00+08:00',
      endTime: '2031-02-02T09:30:00+08:00',
    };
    let receivedId = 0;

    api.createBooking(booking).subscribe((result) => {
      receivedId = result.id;
    });

    const request = http.expectOne('http://localhost:3001/bookings');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(booking);
    request.flush({ id: 12 });
    expect(receivedId).toBe(12);
    http.verify();
  });
});
