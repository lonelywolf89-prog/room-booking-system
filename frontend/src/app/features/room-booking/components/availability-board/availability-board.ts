import { Component, computed, DestroyRef, inject, signal, type OnInit } from '@angular/core';
import { DatePipe, DOCUMENT, formatDate } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, combineLatest, defer, finalize, interval, of, startWith, Subject, switchMap, tap, timeout, timer } from 'rxjs';
import { AvailabilityApi } from '../../services/availability-api';
import { roomAvailability, type TodayAvailability } from '../../models/availability';

@Component({
  selector: 'app-availability-board',
  imports: [FormsModule, DatePipe],
  templateUrl: './availability-board.html',
  styleUrl: './availability-board.css',
})
export class AvailabilityBoard implements OnInit {
  private readonly api = inject(AvailabilityApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly reload = new Subject<void>();
  private readonly clock = signal(Date.now());
  protected readonly snapshot = signal<{ data: TodayAvailability; receivedAt: number; floor: number | null } | null>(null);
  protected readonly floor = signal<number | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly filterWarning = signal('');
  protected readonly fullscreenError = signal('');

  // Advance from server time so a TV with a misconfigured clock still shows correct meeting boundaries.
  protected readonly now = computed(() => {
    const snapshot = this.snapshot();
    return snapshot ? Date.parse(snapshot.data.generatedAt) + this.clock() - snapshot.receivedAt : this.clock();
  });
  protected readonly stale = computed(() => {
    const snapshot = this.snapshot();
    return !snapshot || !!this.error() || this.clock() - snapshot.receivedAt > 75_000
      || formatDate(this.now(), 'yyyy-MM-dd', 'en-US', '+0800') !== snapshot.data.date;
  });
  protected readonly rooms = computed(() => {
    const snapshot = this.snapshot();
    return snapshot?.data.rooms.map(room => roomAvailability(room, this.now(), snapshot.data.opensAt, snapshot.data.closesAt, !this.stale())) ?? [];
  });
  protected readonly availableCount = computed(() => this.rooms().filter(room => room.status === 'available').length);
  protected readonly occupiedCount = computed(() => this.rooms().filter(room => room.status === 'occupied').length);

  ngOnInit(): void {
    interval(1000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.clock.set(Date.now()));
    combineLatest([
      this.route.queryParamMap,
      timer(0, 30_000),
      this.reload.pipe(startWith(undefined)),
    ]).pipe(
      switchMap(([params]) => defer(() => {
        const value = params.get('floor');
        const floor = value !== null && /^(8|9|10|11)$/.test(value) ? Number(value) : null;
        this.filterWarning.set(value !== null && floor === null ? 'Tingkat tidak sah. Memaparkan semua tingkat.' : '');
        this.floor.set(floor);
        if (this.snapshot()?.floor !== floor) this.snapshot.set(null);
        this.loading.set(true);
        return this.api.getToday(floor).pipe(
          timeout(15_000),
          tap(data => {
            const receivedAt = Date.now();
            this.clock.set(receivedAt);
            this.snapshot.set({ data, receivedAt, floor });
            this.error.set('');
          }),
          catchError(() => {
            this.error.set('Sambungan gagal. Status bilik tidak dapat disahkan. Cuba lagi atau tunggu kemas kini automatik.');
            return of(null);
          }),
          finalize(() => this.loading.set(false)),
        );
      })),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe();
  }

  protected changeFloor(floor: number | null): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: { floor }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected refresh(): void { this.reload.next(); }

  protected async fullscreen(): Promise<void> {
    this.fullscreenError.set('');
    try {
      if (this.document.fullscreenElement) await this.document.exitFullscreen();
      else await this.document.documentElement.requestFullscreen();
    } catch {
      this.fullscreenError.set('Paparan penuh tidak tersedia. Gunakan F11 pada pelayar desktop.');
    }
  }
}
