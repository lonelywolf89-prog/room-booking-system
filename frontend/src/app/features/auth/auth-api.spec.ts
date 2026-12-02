import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AuthApi } from './auth-api';

describe('AuthApi', () => {
  const user = { id: 1, username: 'admin', name: 'Admin', email: 'admin@example.com', role: 'ADMIN', mustChangePassword: false };
  let api: AuthApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AuthApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends credentials on login and remembers the returned account', () => {
    api.login(' ADMIN ', ' a test passphrase ').subscribe();
    const request = http.expectOne('http://localhost:3000/auth/login');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ username: 'admin', password: ' a test passphrase ' });
    request.flush(user);
    expect(api.user()).toEqual(user);
  });

  it('restores the account using the cookie after a reload', () => {
    api.restoreSession().subscribe();
    const request = http.expectOne('http://localhost:3000/auth/me');
    expect(request.request.withCredentials).toBe(true);
    request.flush(user);
    expect(api.user()).toEqual(user);
    expect(api.checking()).toBe(false);
  });

  it('shares the pending session check between the header and route guard', () => {
    api.restoreSession().subscribe();
    api.restoreSession().subscribe();
    http.expectOne('http://localhost:3000/auth/me').flush(user);
    expect(api.user()).toEqual(user);
  });

  it('treats an absent session as logged out without an error', () => {
    api.restoreSession().subscribe();
    http.expectOne('http://localhost:3000/auth/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(api.user()).toBeNull();
    expect(api.checking()).toBe(false);
    expect(api.sessionError()).toBe('');
  });

  it('reports a failed session check and allows the login form to be used', () => {
    api.restoreSession().subscribe();
    http.expectOne('http://localhost:3000/auth/me').error(new ProgressEvent('error'));
    expect(api.sessionError()).not.toBe('');
    expect(api.checking()).toBe(false);
  });

  it('keeps the account on failed logout and clears it after successful logout', () => {
    api.login('admin', 'test password').subscribe();
    http.expectOne('http://localhost:3000/auth/login').flush(user);
    api.logout().subscribe({ error: () => {} });
    http.expectOne('http://localhost:3000/auth/logout').error(new ProgressEvent('error'));
    expect(api.user()).toEqual(user);
    api.logout().subscribe();
    const request = http.expectOne('http://localhost:3000/auth/logout');
    expect(request.request.withCredentials).toBe(true);
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(api.user()).toBeNull();
  });
});
