import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AuthApi } from '../auth-api';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  protected readonly auth = inject(AuthApi);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly submitting = signal(false);
  protected readonly error = signal('');
  protected readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.pattern(/^\s*[a-zA-Z0-9._-]{3,32}\s*$/)]],
    password: ['', [Validators.required, Validators.maxLength(128)]],
  });

  protected submit(): void {
    if (this.submitting() || this.auth.checking()) return;
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { username, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.auth.login(username, password).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.submitting.set(false)),
    ).subscribe({
      next: user => {
        this.form.controls.password.reset();
        void this.router.navigateByUrl(user.mustChangePassword ? '/change-password' : '/calendar');
      },
      error: (error: unknown) => {
        this.form.controls.password.reset();
        this.error.set(error instanceof HttpErrorResponse && error.status === 401
          ? 'Nama pengguna atau kata laluan tidak betul.'
          : error instanceof HttpErrorResponse && error.status === 429
            ? 'Terlalu banyak percubaan. Sila cuba lagi selepas satu minit.'
            : 'Tidak dapat log masuk. Pastikan backend sedang berjalan dan cuba lagi.');
      },
    });
  }
}
