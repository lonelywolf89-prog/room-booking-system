import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Room } from '../models/room';

@Injectable({ providedIn: 'root' })
export class RoomApi {
  private readonly http = inject(HttpClient);
  private readonly url = 'http://localhost:3000/rooms';

  getRooms(floor?: number, minCapacity?: number): Observable<Room[]> {
    let params = new HttpParams();
    if (floor !== undefined) params = params.set('floor', floor);
    if (minCapacity !== undefined) params = params.set('minCapacity', minCapacity);

    return this.http.get<Room[]>(this.url, { params });
  }
}
