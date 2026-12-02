import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AuthApi } from '../auth-api';

@Component({
  selector: 'app-change-password',
  imports: [ReactiveFormsModule],
  templateUrl: './change-password.html',
  styleUrl: '../login/login.css',
})
export class ChangePassword {
  protected readonly auth = inject(AuthApi);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal(false);
  protected readonly form = this.fb.nonNullable.group({
    currentPassword: ['', [Validators.required, Validators.maxLength(128)]],
    newPassword: ['', [Validators.required, Validators.minLength(15), Validators.maxLength(128)]],
    confirmPassword: ['', Validators.required],
  });

  protected submit(): void {
    if (this.saving()) return;
    this.error.set('');
    this.success.set(false);
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const { currentPassword, newPassword, confirmPassword } = this.form.getRawValue();
    if (newPassword !== confirmPassword) { this.error.set('Pengesahan kata laluan tidak sepadan.'); return; }
    if (newPassword === currentPassword) { this.error.set('Pilih kata laluan yang berbeza daripada kata laluan semasa.'); return; }
    this.saving.set(true);
    this.auth.changePassword(currentPassword, newPassword).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false)),
    ).subscribe({
      next: () => { this.form.reset(); this.success.set(true); },
      error: (error: unknown) => {
        this.form.reset();
        this.error.set(error instanceof HttpErrorResponse && error.status === 401
          ? 'Kata laluan semasa tidak betul atau sesi tamat. Cuba lagi atau log masuk semula.'
          : error instanceof HttpErrorResponse && error.status === 429
            ? 'Terlalu banyak percubaan. Cuba lagi selepas satu minit.'
            : 'Kata laluan tidak dapat ditukar. Semak sambungan dan cuba lagi.');
      },
    });
  }

  protected openCalendar(): void { void this.router.navigateByUrl('/calendar'); }
}
