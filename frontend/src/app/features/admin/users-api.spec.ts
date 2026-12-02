import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { UsersApi } from './users-api';

describe('UsersApi', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('includes the session cookie in list, create, and status requests', () => {
    const api = TestBed.inject(UsersApi);
    const http = TestBed.inject(HttpTestingController);
    api.getUsers().subscribe();
    let request = http.expectOne('http://localhost:3000/users');
    expect(request.request.withCredentials).toBe(true);
    request.flush([]);
    const input = { username: 'staff', name: 'Staff', email: 'staff@example.com', temporaryPassword: 'Temporary test passphrase' };
    api.createUser(input).subscribe();
    request = http.expectOne('http://localhost:3000/users');
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual(input);
    request.flush({ id: 2 });
    api.setActive(2, false).subscribe();
    request = http.expectOne('http://localhost:3000/users/2/status');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({ isActive: false });
    request.flush({ id: 2, isActive: false });
  });
});
