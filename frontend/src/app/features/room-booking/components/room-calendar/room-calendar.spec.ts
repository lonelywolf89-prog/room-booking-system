import { TestBed } from '@angular/core/testing';
import { RoomCalendar } from './room-calendar';
import { of, throwError, Subject } from 'rxjs';
import { BookingApi } from '../../services/booking-api';
import { Booking } from '../../models/booking';

describe('RoomCalendar monthly navigation', () => {
  afterEach(() => vi.useRealTimers());

  async function render(now: string, getBookings = vi.fn().mockReturnValue(of([]))) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(now));
    await TestBed.configureTestingModule({
      imports: [RoomCalendar],
      providers: [{ provide: BookingApi, useValue: { getBookings } }],
    }).compileComponents();
    const fixture = TestBed.createComponent(RoomCalendar);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, page: fixture.nativeElement as HTMLElement };
  }

  it('uses the Malaysia date and navigates across the year boundary', async () => {
    const { fixture, page } = await render('2026-12-31T17:00:00Z');
    expect(page.querySelector('#month-title')?.textContent).toContain('Januari 2027');
    expect(page.querySelector('[aria-current="date"]')?.getAttribute('aria-label')).toBe('2027-01-01');
    (page.querySelector('[aria-label="Bulan sebelumnya"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('#month-title')?.textContent).toContain('Disember 2026');
    (page.querySelector('[aria-label="Bulan seterusnya"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('#month-title')?.textContent).toContain('Januari 2027');
  });

  const example = (id: number, status: 'CONFIRMED' | 'CANCELLED', startTime: string) => ({
    id, status, startTime, endTime: '2027-01-01T02:00:00Z',
    title: `Meeting ${id}`, bookedByName: 'Ali', attendeeCount: 3,
    room: { name: 'Bilik Perbincangan', floor: 8 },
  });

  it('groups both statuses by Malaysia date, displays details, and handles an empty date', async () => {
    const getBookings = vi.fn().mockReturnValue(of([
      example(1, 'CONFIRMED', '2026-12-31T16:30:00Z'),
      example(2, 'CANCELLED', '2027-01-01T01:00:00Z'),
      example(3, 'CONFIRMED', '2027-02-01T01:00:00Z'),
    ]));
    const { fixture, page } = await render('2027-01-01T04:00:00Z', getBookings);
    const day = page.querySelector('[data-date="2027-01-01"]') as HTMLButtonElement;
    expect(day.textContent).toContain('1 disahkan');
    expect(day.textContent).toContain('1 dibatalkan');
    expect(page.querySelector('.selection-panel')?.textContent).toContain('00:30');
    expect(page.querySelector('.selection-panel')?.textContent).toContain('Meeting 2');
    expect(page.textContent).not.toContain('Meeting 3');
    (page.querySelector('[data-date="2027-01-02"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.selection-panel')?.textContent).toContain('Tiada tempahan');
  });

  it('reloads for the floor and discards the previous request', async () => {
    const previous = new Subject<Booking[]>();
    const getBookings = vi.fn().mockReturnValueOnce(previous).mockReturnValue(of([]));
    const { fixture, page } = await render('2027-01-01T04:00:00Z', getBookings);
    expect(page.querySelector('[role="status"]')?.textContent).toContain('Memuatkan');
    const select = page.querySelector('select') as HTMLSelectElement;
    select.selectedIndex = 2;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(getBookings).toHaveBeenLastCalledWith(undefined, 9);
    previous.next([example(99, 'CONFIRMED', '2027-01-01T01:00:00Z') as Booking]);
    fixture.detectChanges();
    expect(page.textContent).not.toContain('Meeting 99');
    expect(page.querySelector('.selection-panel')?.textContent).toContain('Tiada tempahan');
  });

  it('shows an API error instead of claiming the date has no bookings, and permits retry', async () => {
    const getBookings = vi.fn().mockReturnValueOnce(throwError(() => new Error('offline')))
      .mockReturnValue(of([]));
    const { fixture, page } = await render('2027-01-01T04:00:00Z', getBookings);
    expect(page.querySelector('[role="alert"]')).not.toBeNull();
    expect(page.textContent).not.toContain('Tiada tempahan');
    const refresh = Array.from(page.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Muat semula')!;
    refresh.click();
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')).toBeNull();
    expect(page.textContent).toContain('Tiada tempahan');
  });

  it('aligns a leap February to Monday columns and selects a date', async () => {
    const { fixture, page } = await render('2028-02-10T04:00:00Z');
    expect(page.querySelectorAll('button.day')).toHaveLength(29);
    const firstWeek = page.querySelectorAll('tbody tr:first-child td');
    expect(firstWeek[0].querySelector('button')).toBeNull();
    expect(firstWeek[1].querySelector('button')?.getAttribute('aria-label')).toBe('2028-02-01');
    (page.querySelector('[aria-label="2028-02-29"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('.selection-panel')?.textContent).toContain('2028-02-29');
    const today = Array.from(page.querySelectorAll('.month-actions button')).find(b => b.textContent?.trim() === 'Hari ini') as HTMLButtonElement;
    today.click();
    fixture.detectChanges();
    expect(page.querySelector('[aria-pressed="true"]')?.getAttribute('aria-label')).toBe('2028-02-10');
  });
});
