import { Component, DestroyRef, inject, signal, type OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AuthApi } from '../../auth/auth-api';
import { UsersApi, type ManagedUser } from '../users-api';

@Component({
  selector: 'app-users',
  imports: [ReactiveFormsModule],
  templateUrl: './users.html',
  styleUrl: './users.css',
})
export class Users implements OnInit {
  private readonly api = inject(UsersApi);
  protected readonly auth = inject(AuthApi);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  protected readonly users = signal<ManagedUser[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly changingId = signal<number | null>(null);
  protected readonly error = signal('');
  protected readonly success = signal('');
  protected readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.pattern(/^\s*[a-zA-Z0-9._-]{3,32}\s*$/)]],
    name: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    temporaryPassword: ['', [Validators.required, Validators.minLength(15), Validators.maxLength(128)]],
    confirmPassword: ['', Validators.required],
  });

  ngOnInit(): void { this.loadUsers(); }

  protected loadUsers(): void {
    if (this.loading() || this.saving() || this.changingId() !== null) return;
    this.error.set('');
    this.loading.set(true);
    this.api.getUsers().pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false)),
    ).subscribe({
      next: users => this.users.set(users),
      error: error => { this.users.set([]); this.handleError(error); },
    });
  }

  protected createUser(): void {
    if (this.saving() || this.loading() || this.changingId() !== null) return;
    this.error.set('');
    this.success.set('');
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const values = this.form.getRawValue();
    if (values.temporaryPassword !== values.confirmPassword) {
      this.error.set('Pengesahan kata laluan tidak sepadan.');
      return;
    }
    this.saving.set(true);
    this.api.createUser({
      username: values.username.trim().toLowerCase(), name: values.name.trim(),
      email: values.email.trim().toLowerCase(), temporaryPassword: values.temporaryPassword,
    }).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.saving.set(false)),
    ).subscribe({
      next: user => {
        this.users.update(users => [...users, user].sort((a, b) => a.name.localeCompare(b.name)));
        this.form.reset();
        this.success.set(`Akaun ${user.username} berjaya dicipta.`);
      },
      error: error => {
        this.form.controls.temporaryPassword.reset();
        this.form.controls.confirmPassword.reset();
        this.handleError(error);
      },
    });
  }

  protected toggleStatus(user: ManagedUser): void {
    if (user.role === 'ADMIN' || user.id === this.auth.user()?.id || this.loading() || this.saving() || this.changingId() !== null) return;
    const action = user.isActive ? 'Nyahaktifkan' : 'Aktifkan';
    if (!window.confirm(`${action} akaun ${user.username}?`)) return;
    this.error.set('');
    this.success.set('');
    this.changingId.set(user.id);
    this.api.setActive(user.id, !user.isActive).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => this.changingId.set(null)),
    ).subscribe({
      next: updated => {
        this.users.update(users => users.map(item => item.id === updated.id ? updated : item));
        this.success.set(`Status akaun ${updated.username} berjaya dikemas kini.`);
      },
      error: error => this.handleError(error),
    });
  }

  private handleError(error: unknown): void {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      this.auth.restoreSession().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        void this.router.navigateByUrl('/login');
      });
    }
    this.error.set(error instanceof HttpErrorResponse && error.status === 409
      ? 'Nama pengguna atau emel sudah digunakan.'
      : error instanceof HttpErrorResponse && error.status === 403
        ? 'Akses pentadbir diperlukan. Akaun admin tidak boleh dinyahaktifkan di sini.'
        : error instanceof HttpErrorResponse && error.status === 401
          ? 'Sesi tamat. Sila log masuk semula.'
          : 'Permintaan gagal. Semak sambungan backend dan cuba lagi.');
  }
}
