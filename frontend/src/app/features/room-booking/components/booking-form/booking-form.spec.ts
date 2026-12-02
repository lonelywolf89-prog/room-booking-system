import { AuthApi } from '../../../auth/auth-api';
import { By } from '@angular/platform-browser';
import { FormGroupDirective } from '@angular/forms';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { BookingApi } from '../../services/booking-api';
import { RoomApi } from '../../services/room-api';
import { BookingForm } from './booking-form';
import { HttpErrorResponse } from '@angular/common/http';

const existingBooking = {
  canManage: true,
  id: 12,
  roomId: 1,
  bookedByName: 'Pengguna Ujian',
  bookedByEmail: 'ujian@example.com',
  department: null,
  title: 'Tajuk asal',
  attendeeCount: 1,
  startTime: '2031-02-02T01:00:00.123Z',
  endTime: '2031-02-02T01:30:00.456Z',
  status: 'CONFIRMED' as const,
  notes: null,
  room: { id: 1, name: 'Bilik Ujian', floor: 8, capacity: 10, isActive: true },
};

describe('BookingForm', () => {
  let fixture: ComponentFixture<BookingForm>;
  let editId: string | null;

  beforeEach(async () => {
    editId = null;
    await TestBed.configureTestingModule({
      imports: [BookingForm],
      providers: [
        provideRouter([]),
        { provide: AuthApi, useValue: { user: () => ({ id: 1, name: 'Pengguna Ujian', email: 'ujian@example.com' }) } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: (name: string) => (name === 'id' ? editId : null) },
              queryParamMap: { get: () => null },
            },
          },
        },
        {
          provide: RoomApi,
          useValue: {
            getRooms: () =>
              of([
                {
                  id: 1,
                  name: 'Bilik Ujian',
                  floor: 8,
                  capacity: 10,
                  isActive: true,
                  facilities: [],
                },
              ]),
          },
        },
        {
          provide: BookingApi,
          useValue: {
            createBooking: vi.fn().mockReturnValue(of({ id: 42 })),
            getBooking: vi.fn().mockReturnValue(of(existingBooking)),
            updateBooking: vi.fn().mockReturnValue(of({ ...existingBooking, title: 'Tajuk edit' })),
          },
        },
      ],
    }).compileComponents();
  });
  async function createFixture(): Promise<void> {
    fixture = TestBed.createComponent(BookingForm);
    await fixture.whenStable();
  }

  it('creates the component', async () => {
    await createFixture();
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('prefills and locks organiser details from the signed-in account', async () => {
    await createFixture();
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const name = page.querySelector('#bookedByName') as HTMLInputElement;
    expect(name.value).toBe('Pengguna Ujian');
    expect(name.readOnly).toBe(true);
    expect((page.querySelector('#bookedByEmail') as HTMLInputElement).readOnly).toBe(true);
  });

  it('blocks direct edit-page access for another user booking', async () => {
    editId = '12';
    vi.spyOn(TestBed.inject(BookingApi), 'getBooking').mockReturnValue(of({ ...existingBooking, canManage: false }));
    await createFixture();
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.textContent).toContain('Anda hanya boleh mengedit tempahan sendiri');
    expect(page.querySelector('form')).toBeNull();
  });

  it('sends a valid new booking using Malaysia time', async () => {
    await createFixture();
    fixture.detectChanges();
    const formElement = fixture.debugElement.query(By.directive(FormGroupDirective));
    const form = formElement.injector.get(FormGroupDirective).form;

    form.setValue({
      roomId: 1,
      title: 'Ujian',
      bookedByName: 'Pengguna Ujian',
      bookedByEmail: 'ujian@example.com',
      department: '',
      date: '2031-02-02',
      startTime: '09:00',
      endTime: '09:30',
      attendeeCount: 1,
      notes: '',
    });
    formElement.nativeElement.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    expect(TestBed.inject(BookingApi).createBooking).toHaveBeenCalledWith({
      roomId: 1,
      title: 'Ujian',
      bookedByName: 'Pengguna Ujian',
      bookedByEmail: 'ujian@example.com',
      department: '',
      attendeeCount: 1,
      startTime: '2031-02-02T09:00:00+08:00',
      endTime: '2031-02-02T09:30:00+08:00',
      notes: '',
    });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Tempahan berjaya dibuat. ID: 42',
    );
  });

  it('loads and updates an existing booking without corrupting its time format', async () => {
    editId = '12';
    await createFixture();
    fixture.detectChanges();
    await fixture.whenStable();

    const formElement = fixture.debugElement.query(By.directive(FormGroupDirective));
    const form = formElement.injector.get(FormGroupDirective).form;
    expect(form.controls['title'].value).toBe('Tajuk asal');
    expect(form.controls['startTime'].value).toBe('09:00:00.123');
    expect(form.controls['endTime'].value).toBe('09:30:00.456');
    form.controls['title'].setValue('Tajuk edit');

    formElement.nativeElement.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    const api = TestBed.inject(BookingApi);
    expect(api.getBooking).toHaveBeenCalledWith(12);
    expect(api.updateBooking).toHaveBeenCalledWith(12, {
      roomId: 1,
      title: 'Tajuk edit',
      bookedByName: 'Pengguna Ujian',
      bookedByEmail: 'ujian@example.com',
      department: '',
      attendeeCount: 1,
      startTime: '2031-02-02T09:00:00.123+08:00',
      endTime: '2031-02-02T09:30:00.456+08:00',
      notes: '',
    });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Tempahan 12 berjaya dikemas kini.',
    );
  });

  it('shows a conflict message when an edit overlaps another booking', async () => {
    editId = '12';
    await createFixture();
    fixture.detectChanges();
    await fixture.whenStable();

    const api = TestBed.inject(BookingApi);
    vi.spyOn(api, 'updateBooking').mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { message: 'Room is already booked for this time' },
          }),
      ),
    );

    const formElement = fixture.debugElement.query(By.directive(FormGroupDirective));
    const form = formElement.injector.get(FormGroupDirective).form;
    form.controls['title'].setValue('Cuba edit yang bertindih');
    formElement.nativeElement.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    expect(api.updateBooking).toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Bilik sudah ditempah pada waktu tersebut. Pilih waktu lain.',
    );
  });
  it('does not send an empty form', async () => {
    await createFixture();
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    page.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    fixture.detectChanges();

    expect(page.textContent).toContain('Sila semak maklumat dalam borang.');
    expect(TestBed.inject(BookingApi).createBooking).not.toHaveBeenCalled();
  });
});
