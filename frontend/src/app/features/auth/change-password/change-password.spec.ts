import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ChangePassword } from './change-password';
import { AuthApi } from '../auth-api';

describe('password change page', () => {
  async function setup() {
    await TestBed.configureTestingModule({ imports: [ChangePassword], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] }).compileComponents();
    const fixture = TestBed.createComponent(ChangePassword);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    function fill(id: string, value: string) {
      const input = page.querySelector(`#${id}`) as HTMLInputElement;
      input.value = value; input.dispatchEvent(new Event('input'));
    }
    function submit() { page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true })); fixture.detectChanges(); }
    return { fixture, page, http, fill, submit };
  }
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('rejects missing fields and mismatched passwords before calling the API', async () => {
    const { page, http, fill, submit } = await setup();
    submit(); http.expectNone('http://localhost:3000/auth/change-password');
    fill('current-password', 'old passphrase');
    fill('new-password', 'A new long passphrase');
    fill('confirm-password', 'A different passphrase');
    submit();
    expect(page.textContent).toContain('tidak sepadan');
    http.expectNone('http://localhost:3000/auth/change-password');
  });

  it('sends credentials, updates the account and clears password inputs after success', async () => {
    const { fixture, page, http, fill, submit } = await setup();
    fill('current-password', 'old passphrase');
    fill('new-password', 'A new long passphrase');
    fill('confirm-password', 'A new long passphrase');
    submit();
    const request = http.expectOne('http://localhost:3000/auth/change-password');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({ currentPassword: 'old passphrase', newPassword: 'A new long passphrase' });
    request.flush({ id: 2, username: 'staff', mustChangePassword: false });
    fixture.detectChanges();
    expect(TestBed.inject(AuthApi).user()?.mustChangePassword).toBe(false);
    expect(page.querySelector('[role="status"]')?.textContent).toContain('berjaya ditukar');
    expect(page.querySelector('input')).toBeNull();
  });

  it('explains rejection of the current password and clears all password inputs', async () => {
    const { fixture, page, http, fill, submit } = await setup();
    fill('current-password', 'wrong password');
    fill('new-password', 'A new long passphrase');
    fill('confirm-password', 'A new long passphrase');
    submit();
    http.expectOne('http://localhost:3000/auth/change-password').flush({}, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('tidak betul');
    expect(Array.from(page.querySelectorAll('input')).every(input => input.value === '')).toBe(true);
  });
});
