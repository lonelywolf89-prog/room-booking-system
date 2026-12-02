import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { BookingApi } from '../../services/booking-api';
import { BookingSchedule } from './booking-schedule';
import { provideRouter } from '@angular/router';

describe('BookingSchedule', () => {
  it('displays bookings returned by the API in Malaysia time', async () => {
    const getBookings = vi.fn().mockReturnValue(
      of([
        {
          id: 1,
          title: 'Mesyuarat Contoh',
          bookedByName: 'Ali',
          attendeeCount: 2,
          startTime: '2030-01-02T01:00:00Z',
          endTime: '2030-01-02T01:30:00Z',
          status: 'CONFIRMED',
          room: { name: 'Bilik Contoh', floor: 8 },
        },
      ]),
    );
    await TestBed.configureTestingModule({
      imports: [BookingSchedule],
      providers: [provideRouter([]), { provide: BookingApi, useValue: { getBookings } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(BookingSchedule);
    fixture.detectChanges();
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Mesyuarat Contoh');
    expect(page.textContent).toContain('02/01/2030 09:00');
  });

  it('shows an error when the API fails', async () => {
    const getBookings = vi.fn().mockReturnValue(throwError(() => new Error('API unavailable')));
    await TestBed.configureTestingModule({
      imports: [BookingSchedule],
      providers: [provideRouter([]), { provide: BookingApi, useValue: { getBookings } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(BookingSchedule);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
    ).toContain('Tidak dapat memuatkan tempahan');
  });

  it('hides edit and cancel controls on other users bookings', async () => {
    await TestBed.configureTestingModule({
      imports: [BookingSchedule],
      providers: [provideRouter([]), { provide: BookingApi, useValue: { getBookings: () => of([
        { id: 3, title: 'Other meeting', status: 'CONFIRMED', canManage: false, room: { name: 'Room', floor: 8 }, startTime: '2030-01-02T01:00:00Z', endTime: '2030-01-02T02:00:00Z' },
      ]) } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(BookingSchedule);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('article button')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('article a')).toBeNull();
  });

  describe('BookingSchedule cancellation', () => {
    const booking = {
      canManage: true,
      id: 9,
      title: 'Mesyuarat Contoh',
      bookedByName: 'Ali',
      attendeeCount: 2,
      startTime: '2030-01-02T01:00:00Z',
      endTime: '2030-01-02T01:30:00Z',
      status: 'CONFIRMED',
      room: { name: 'Bilik Contoh', floor: 8 },
    };

    afterEach(() => vi.restoreAllMocks());

    it.each([false, true])('handles confirmation choice %s', async (confirmed) => {
      vi.spyOn(window, 'confirm').mockReturnValue(confirmed);
      const getBookings = vi.fn().mockReturnValue(of([booking]));
      const cancelBooking = vi.fn().mockReturnValue(of({ ...booking, status: 'CANCELLED' }));
      await TestBed.configureTestingModule({
        imports: [BookingSchedule],
        providers: [
          provideRouter([]),
          { provide: BookingApi, useValue: { getBookings, cancelBooking } },
        ],
      }).compileComponents();
      const fixture = TestBed.createComponent(BookingSchedule);
      fixture.detectChanges();
      const button = (fixture.nativeElement as HTMLElement).querySelector('article button');
      expect(button).not.toBeNull();
      (button as HTMLButtonElement).click();

      if (confirmed) {
        expect(cancelBooking).toHaveBeenCalledWith(9);
        expect(getBookings).toHaveBeenCalledTimes(2);
      } else {
        expect(cancelBooking).not.toHaveBeenCalled();
        expect(getBookings).toHaveBeenCalledTimes(1);
      }
    });

    it('shows an error when cancellation fails', async () => {
      vi.spyOn(window, 'confirm').mockReturnValue(true);
      const getBookings = vi.fn().mockReturnValue(of([booking]));
      const cancelBooking = vi
        .fn()
        .mockReturnValue(throwError(() => new Error('Cancellation failed')));
      await TestBed.configureTestingModule({
        imports: [BookingSchedule],
        providers: [
          provideRouter([]),
          { provide: BookingApi, useValue: { getBookings, cancelBooking } },
        ],
      }).compileComponents();
      const fixture = TestBed.createComponent(BookingSchedule);
      fixture.detectChanges();
      const button = (fixture.nativeElement as HTMLElement).querySelector('article button');
      expect(button).not.toBeNull();
      (button as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(
        (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
      ).toContain('Tempahan tidak dapat dibatalkan');
    });
  });
});
