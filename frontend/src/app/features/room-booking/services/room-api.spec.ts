import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RoomApi } from './room-api';

describe('RoomApi', () => {
  it('sends the selected room filters to the backend', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const api = TestBed.inject(RoomApi);
    const http = TestBed.inject(HttpTestingController);
    let receivedCount = -1;

    api.getRooms(8, 10).subscribe((rooms) => {
      receivedCount = rooms.length;
    });

    const request = http.expectOne(
      (req) =>
        req.url === 'http://localhost:3000/rooms' &&
        req.params.get('floor') === '8' &&
        req.params.get('minCapacity') === '10',
    );
    expect(request.request.method).toBe('GET');
    request.flush([]);
    expect(receivedCount).toBe(0);
    http.verify();
  });
});
