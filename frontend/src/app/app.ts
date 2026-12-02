import { Component, DestroyRef, inject, signal, type OnInit } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AuthApi } from './features/auth/auth-api';

@Component({
  imports: [RouterLink, RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit {
  protected readonly title = signal('frontend');
  protected readonly auth = inject(AuthApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly loggingOut = signal(false);
  protected readonly logoutError = signal('');

  ngOnInit(): void {
    this.auth.restoreSession().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  protected logout(): void {
    if (this.loggingOut()) return;
    this.logoutError.set('');
    this.loggingOut.set(true);
    this.auth.logout().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loggingOut.set(false)),
    ).subscribe({
      next: () => { void this.router.navigateByUrl('/'); },
      error: () => this.logoutError.set('Log keluar gagal. Sila cuba lagi.'),
    });
  }
}
