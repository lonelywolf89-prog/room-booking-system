import { Component, inject, signal, type OnDestroy, type OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subscription } from 'rxjs';
import { Room } from '../../models/room';
import { RoomApi } from '../../services/room-api';
import { HttpErrorResponse } from '@angular/common/http';
import { BookingApi } from '../../services/booking-api';
import { ActivatedRoute } from '@angular/router';
import { formatDate } from '@angular/common';
import { AuthApi } from '../../../auth/auth-api';

@Component({
  selector: 'app-booking-form',
  imports: [ReactiveFormsModule],
  templateUrl: './booking-form.html',
  styleUrl: './booking-form.css',
})
export class BookingForm implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly roomApi = inject(RoomApi);
  private readonly route = inject(ActivatedRoute);
  private readonly subscriptions = new Subscription();
  private readonly bookingApi = inject(BookingApi);
  private readonly auth = inject(AuthApi);

  protected readonly rooms = signal<Room[]>([]);
  protected readonly loadingRooms = signal(false);
  protected readonly roomError = signal('');
  protected readonly roomSelectionMessage = signal('');
  protected readonly submitting = signal(false);
  protected readonly submitError = signal('');
  protected readonly submitSuccess = signal('');
  protected readonly bookingId = signal<number | null>(null);
  protected readonly loadingBooking = signal(false);
  protected readonly bookingLoadError = signal('');

  protected readonly form = this.fb.nonNullable.group({
    roomId: [0, [Validators.required, Validators.min(1)]],
    title: ['', [Validators.required, Validators.pattern(/\S/)]],
    bookedByName: ['', [Validators.required, Validators.pattern(/\S/)]],
    bookedByEmail: ['', [Validators.required, Validators.email]],
    department: [''],
    date: ['', Validators.required],
    startTime: ['', Validators.required],
    endTime: ['', Validators.required],
    attendeeCount: [1, [Validators.required, Validators.min(1), Validators.pattern(/^[1-9]\d*$/)]],
    notes: [''],
  });

  ngOnInit(): void {
    this.fillAccountDetails();
    this.loadRooms();
    this.loadBooking();
  }

  private fillAccountDetails(): void {
    const user = this.auth.user();
    if (user) this.form.patchValue({ bookedByName: user.name, bookedByEmail: user.email });
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  protected loadRooms(): void {
    this.loadingRooms.set(true);
    this.roomError.set('');
    this.subscriptions.add(
      this.roomApi.getRooms().subscribe({
        next: (rooms) => {
          this.rooms.set(rooms.filter((room) => room.isActive));
          const requestedId = this.route.snapshot.queryParamMap.get('roomId');
          this.roomSelectionMessage.set('');

          if (requestedId !== null) {
            const selectedRoom = this.rooms().find((room) => String(room.id) === requestedId);
            if (selectedRoom) {
              this.form.controls.roomId.setValue(selectedRoom.id);
            } else {
              this.roomSelectionMessage.set(
                'Bilik yang dipilih tidak tersedia. Sila pilih bilik lain.',
              );
            }
          }
          this.loadingRooms.set(false);
        },
        error: (error: unknown) => {
          console.error('Gagal mendapatkan bilik:', error);
          this.loadingRooms.set(false);
          this.roomError.set('Tidak dapat memuatkan bilik. Pastikan backend sedang berjalan.');
        },
      }),
    );
  }
  private loadBooking(): void {
    const idText = this.route.snapshot.paramMap.get('id');
    if (idText === null) return;

    const id = Number(idText);
    if (!/^[1-9]\d*$/.test(idText) || !Number.isSafeInteger(id)) {
      this.bookingLoadError.set('ID tempahan tidak sah.');
      return;
    }

    this.bookingId.set(id);
    this.loadingBooking.set(true);
    this.bookingLoadError.set('');
    this.subscriptions.add(
      this.bookingApi.getBooking(id).subscribe({
        next: (booking) => {
          this.loadingBooking.set(false);
          if (booking.status !== 'CONFIRMED') {
            this.bookingLoadError.set('Tempahan yang dibatalkan tidak boleh diedit.');
            return;
          }
          if (!booking.canManage) {
            this.bookingLoadError.set('Anda hanya boleh mengedit tempahan sendiri.');
            return;
          }

          this.form.patchValue({
            roomId: booking.roomId,
            title: booking.title,
            bookedByName: booking.bookedByName,
            bookedByEmail: booking.bookedByEmail,
            department: booking.department ?? '',
            date: formatDate(booking.startTime, 'yyyy-MM-dd', 'en-US', '+0800'),
            startTime: formatDate(booking.startTime, 'HH:mm:ss.SSS', 'en-US', '+0800'),
            endTime: formatDate(booking.endTime, 'HH:mm:ss.SSS', 'en-US', '+0800'),
            attendeeCount: booking.attendeeCount,
            notes: booking.notes ?? '',
          });
        },
        error: (error: unknown) => {
          console.error('Gagal mendapatkan tempahan:', error);
          this.loadingBooking.set(false);
          this.bookingLoadError.set(
            'Tidak dapat memuatkan tempahan. Semak ID dan sambungan backend.',
          );
        },
      }),
    );
  }

  protected submitBooking(): void {
    if (this.submitting() || this.loadingBooking() || this.bookingLoadError()) return;

    this.submitError.set('');
    this.submitSuccess.set('');

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.submitError.set('Sila semak maklumat dalam borang.');
      return;
    }

    const values = this.form.getRawValue();
    const selectedRoom = this.rooms().find((room) => room.id === values.roomId);

    if (!selectedRoom) {
      this.submitError.set('Sila pilih bilik yang aktif.');
      return;
    }

    const booking = {
      roomId: values.roomId,
      title: values.title.trim(),
      bookedByName: values.bookedByName.trim(),
      bookedByEmail: values.bookedByEmail.trim(),
      department: values.department.trim(),
      attendeeCount: values.attendeeCount,
      startTime: `${values.date}T${values.startTime}${values.startTime.length === 5 ? ':00' : ''}+08:00`,
      endTime: `${values.date}T${values.endTime}${values.endTime.length === 5 ? ':00' : ''}+08:00`,
      notes: values.notes.trim(),
    };

    const bookingId = this.bookingId();
    const request =
      bookingId === null
        ? this.bookingApi.createBooking(booking)
        : this.bookingApi.updateBooking(bookingId, booking);

    this.submitting.set(true);
    this.subscriptions.add(
      request.subscribe({
        next: (savedBooking) => {
          this.submitting.set(false);
          this.submitSuccess.set(
            bookingId === null
              ? `Tempahan berjaya dibuat. ID: ${savedBooking.id}`
              : `Tempahan ${savedBooking.id} berjaya dikemas kini.`,
          );
          if (bookingId === null) { this.form.reset(); this.fillAccountDetails(); }
        },
        error: (error: unknown) => {
          console.error('Gagal menyimpan tempahan:', error);
          this.submitting.set(false);

          let message = 'Tempahan tidak dapat disimpan. Sila cuba lagi.';
          if (error instanceof HttpErrorResponse) {
            if (error.status === 403) {
              message = 'Anda tidak dibenarkan mengubah tempahan ini.';
            } else if (error.status === 401) {
              message = 'Sesi tamat. Sila log masuk semula.';
            } else if (error.status === 409) {
              message = 'Bilik sudah ditempah pada waktu tersebut. Pilih waktu lain.';
            } else if (error.status === 400) {
              const body: unknown = error.error;
              if (body && typeof body === 'object' && 'message' in body) {
                const detail = body.message;
                if (typeof detail === 'string') {
                  message = detail;
                } else if (Array.isArray(detail)) {
                  const messages = detail.filter(
                    (item): item is string => typeof item === 'string',
                  );
                  if (messages.length > 0) message = messages.join(', ');
                }
              }
            }
          }
          this.submitError.set(message);
        },
      }),
    );
  }
}
