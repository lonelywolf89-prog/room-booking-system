import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { catchError, finalize, of, shareReplay, tap, type Observable } from 'rxjs';

export interface SignedInUser {
  id: number;
  username: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'USER';
  mustChangePassword: boolean;
}

@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);
  private readonly url = 'http://localhost:3000/auth';
  private readonly currentUser = signal<SignedInUser | null>(null);
  readonly user = this.currentUser.asReadonly();
  readonly checking = signal(true);
  readonly sessionError = signal('');
  private sessionRequest?: Observable<SignedInUser | null>;

  restoreSession() {
    if (this.sessionRequest) return this.sessionRequest;
    this.checking.set(true);
    this.sessionError.set('');
    this.sessionRequest = this.http.get<SignedInUser>(`${this.url}/me`, { withCredentials: true }).pipe(
      tap(user => this.currentUser.set(user)),
      catchError((error: unknown) => {
        this.currentUser.set(null);
        if (!(error instanceof HttpErrorResponse && error.status === 401)) {
          this.sessionError.set('Tidak dapat menyemak sesi. Pastikan backend sedang berjalan.');
        }
        return of(null);
      }),
      finalize(() => {
        this.checking.set(false);
        this.sessionRequest = undefined;
      }),
      shareReplay({ bufferSize: 1, refCount: true }),
    );
    return this.sessionRequest;
  }

  login(username: string, password: string) {
    return this.http.post<SignedInUser>(`${this.url}/login`,
      { username: username.trim().toLowerCase(), password }, { withCredentials: true },
    ).pipe(tap(user => {
      this.currentUser.set(user);
      this.sessionError.set('');
    }));
  }

  logout() {
    return this.http.post<void>(`${this.url}/logout`, {}, { withCredentials: true }).pipe(
      tap(() => {
        this.currentUser.set(null);
        this.sessionError.set('');
      }),
    );
  }

  changePassword(currentPassword: string, newPassword: string) {
    return this.http.post<SignedInUser>(`${this.url}/change-password`,
      { currentPassword, newPassword }, { withCredentials: true },
    ).pipe(tap(user => this.currentUser.set(user)));
  }
}
