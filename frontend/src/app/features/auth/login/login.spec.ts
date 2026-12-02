import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { Login } from './login';
import { AuthApi } from '../auth-api';

describe('Login page', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    TestBed.inject(AuthApi).checking.set(false);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    function fill(id: string, value: string) {
      const input = page.querySelector(id) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    function submit() {
      page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      fixture.detectChanges();
    }
    return { fixture, page, http, fill, submit, navigate };
  }

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('shows validation errors without sending an empty form', async () => {
    const { page, http, submit } = await setup();
    submit();
    expect(page.textContent).toContain('Gunakan 3–32 aksara');
    http.expectNone('http://localhost:3000/auth/login');
  });

  it('logs in, prevents duplicate submission, clears the password, and opens the calendar', async () => {
    const { fixture, page, http, fill, submit, navigate } = await setup();
    fill('#login-username', 'admin');
    fill('#login-password', 'a test passphrase');
    submit();
    expect((page.querySelector('button') as HTMLButtonElement).disabled).toBe(true);
    submit();
    http.expectOne('http://localhost:3000/auth/login').flush({ id: 1, name: 'Admin', role: 'ADMIN' });
    fixture.detectChanges();
    expect(navigate).toHaveBeenCalledWith('/calendar');
    expect(page.querySelector('input[type="password"]')).toBeNull();
  });

  it.each([401, 429, 500])('explains an HTTP %s failure and clears the password', async (status) => {
    const { fixture, page, http, fill, submit, navigate } = await setup();
    fill('#login-username', 'admin');
    fill('#login-password', 'a test passphrase');
    submit();
    http.expectOne('http://localhost:3000/auth/login').flush({}, { status, statusText: 'Error' });
    fixture.detectChanges();
    const message = status === 401 ? 'Nama pengguna atau kata laluan tidak betul' : status === 429 ? 'Terlalu banyak percubaan' : 'Tidak dapat log masuk';
    expect(page.querySelector('[role="alert"]')?.textContent).toContain(message);
    expect((page.querySelector('#login-password') as HTMLInputElement).value).toBe('');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('sends temporary-password users to the password-change page', async () => {
    const { http, fill, submit, navigate } = await setup();
    fill('#login-username', 'staff');
    fill('#login-password', 'A temporary passphrase');
    submit();
    http.expectOne('http://localhost:3000/auth/login').flush({ id: 2, name: 'Staff', role: 'USER', mustChangePassword: true });
    expect(navigate).toHaveBeenCalledWith('/change-password');
  });
});
