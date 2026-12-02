import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { sessionInterceptor } from './session.interceptor';

it('sends cookies only to this application API', () => {
  TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([sessionInterceptor])), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpClient);
  const requests = TestBed.inject(HttpTestingController);
  for (const [url, expected] of [['http://localhost:3000/bookings', true], ['https://example.com/', false], ['http://localhost:3000.evil.example/bookings', false]] as const) {
    http.get(url).subscribe();
    const request = requests.expectOne(url);
    expect(request.request.withCredentials).toBe(expected);
    request.flush([]);
  }
  requests.verify();
});
