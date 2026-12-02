import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { AvailabilityBoard } from './availability-board';
import { AvailabilityApi } from '../../services/availability-api';

describe('today board', () => {
  let fixture: ComponentFixture<AvailabilityBoard>;
  const snapshot = {
    date: '2026-12-01', generatedAt: '2026-12-01T01:00:00Z', opensAt: '2026-12-01T00:00:00Z', closesAt: '2026-12-01T09:00:00Z',
    rooms: [{ id: 1, name: 'Bilik Ujian', floor: 8, capacity: 6, bookings: [
      { id: 1, title: 'Team Meeting', bookedByName: 'Ali', startTime: '2026-12-01T01:00:00Z', endTime: '2026-12-01T02:00:00Z' },
    ] }],
  };

  async function setup(floor?: string) {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-01T01:00:00Z'));
    const params = new BehaviorSubject(convertToParamMap(floor ? { floor } : {}));
    const getToday = vi.fn().mockReturnValue(of(snapshot));
    await TestBed.configureTestingModule({ imports: [AvailabilityBoard], providers: [
      provideRouter([]), { provide: ActivatedRoute, useValue: { queryParamMap: params } },
      { provide: AvailabilityApi, useValue: { getToday } },
    ] }).compileComponents();
    fixture = TestBed.createComponent(AvailabilityBoard);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
    return { params, getToday, page: fixture.nativeElement as HTMLElement };
  }

  afterEach(() => { fixture?.destroy(); vi.useRealTimers(); });

  it('loads a bookmarked floor and displays titles and organisers', async () => {
    const { getToday, page } = await setup('8');
    expect(getToday).toHaveBeenCalledWith(8);
    expect(page.textContent).toContain('Team Meeting');
    expect(page.textContent).toContain('Penganjur: Ali');
    expect(page.querySelector('.status')?.textContent).toContain('Sedang digunakan');
    expect(page.textContent).toContain('Terakhir:');
  });

  it('updates on a 30-second interval, marks failures unknown and recovers', async () => {
    const { getToday, page } = await setup();
    getToday.mockReturnValue(throwError(() => new Error('offline')));
    await vi.advanceTimersByTimeAsync(30_000);
    fixture.detectChanges();
    expect(getToday).toHaveBeenCalledTimes(2);
    expect(page.querySelector('[role="alert"]')).not.toBeNull();
    expect(page.querySelector('.status')?.textContent).toContain('Status tidak diketahui');
    getToday.mockReturnValue(of(snapshot));
    (Array.from(page.querySelectorAll('button')).find(button => button.textContent?.includes('Muat semula')) as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')).toBeNull();
    expect(page.querySelector('.status')?.textContent).toContain('Sedang digunakan');
  });

  it('reloads when the URL floor changes and saves selector changes in the URL', async () => {
    const { params, getToday, page } = await setup('8');
    params.next(convertToParamMap({ floor: '9' }));
    fixture.detectChanges();
    expect(getToday).toHaveBeenLastCalledWith(9);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const select = page.querySelector('select') as HTMLSelectElement;
    select.selectedIndex = 4;
    select.dispatchEvent(new Event('change'));
    expect(navigate).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { floor: 11 } }));
  });

  it('falls back to all floors for an invalid bookmark with a visible explanation', async () => {
    const { getToday, page } = await setup('99');
    expect(getToday).toHaveBeenCalledWith(null);
    expect(page.textContent).toContain('Tingkat tidak sah');
  });
});
