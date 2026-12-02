import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { TodayAvailability } from '../models/availability';

@Injectable({ providedIn: 'root' })
export class AvailabilityApi {
  private readonly http = inject(HttpClient);

  getToday(floor: number | null) {
    const params = floor === null ? new HttpParams() : new HttpParams().set('floor', floor);
    return this.http.get<TodayAvailability>('http://localhost:3000/rooms/availability/today', { params });
  }
}
