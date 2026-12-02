import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError, Subject } from 'rxjs';
import { Users } from './users';
import { UsersApi, type ManagedUser } from '../users-api';
import { AuthApi } from '../../auth/auth-api';

describe('admin users page', () => {
  const admin: ManagedUser = { id: 1, username: 'admin', name: 'Admin', email: 'admin@example.com', role: 'ADMIN', isActive: true, mustChangePassword: false, createdAt: '' };
  const staff: ManagedUser = { ...admin, id: 2, username: 'staff', name: 'Staff', role: 'USER', mustChangePassword: true };
  afterEach(() => vi.restoreAllMocks());

  async function setup() {
    const api = {
      getUsers: vi.fn().mockReturnValue(of([admin, staff])),
      createUser: vi.fn().mockReturnValue(of({ ...staff, id: 3, username: 'new.staff' })),
      setActive: vi.fn().mockReturnValue(of({ ...staff, isActive: false })),
    };
    await TestBed.configureTestingModule({ imports: [Users], providers: [
      provideRouter([]), { provide: UsersApi, useValue: api },
      { provide: AuthApi, useValue: { user: signal(admin), restoreSession: () => of(admin) } },
    ] }).compileComponents();
    const fixture = TestBed.createComponent(Users);
    fixture.detectChanges();
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    function fill(id: string, value: string) {
      const input = page.querySelector(`#${id}`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    function fillForm() {
      fill('new-username', ' NEW.STAFF ');
      fill('new-name', ' New Staff ');
      fill('new-email', 'new@example.com');
      fill('new-password', 'A temporary test passphrase');
      fill('confirm-password', 'A temporary test passphrase');
    }
    function submit() {
      page.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      fixture.detectChanges();
    }
    return { api, fixture, page, fill, fillForm, submit };
  }

  it('lists users and does not offer admin deactivation', async () => {
    const { page } = await setup();
    expect(page.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(page.querySelector('tbody tr')?.querySelector('button')).toBeNull();
  });

  it('validates required fields and matching passwords before sending', async () => {
    const { api, page, fill, fillForm, submit } = await setup();
    submit();
    expect(api.createUser).not.toHaveBeenCalled();
    fillForm();
    fill('confirm-password', 'A different passphrase');
    submit();
    expect(api.createUser).not.toHaveBeenCalled();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('tidak sepadan');
  });

  it('creates a normal user without a role override and clears password inputs', async () => {
    const { api, fixture, page, fillForm, submit } = await setup();
    const pending = new Subject<ManagedUser>();
    api.createUser.mockReturnValue(pending);
    fillForm();
    submit();
    submit();
    expect(api.createUser).toHaveBeenCalledTimes(1);
    expect(api.createUser).toHaveBeenCalledWith({ username: 'new.staff', name: 'New Staff', email: 'new@example.com', temporaryPassword: 'A temporary test passphrase' });
    pending.next({ ...staff, id: 3, username: 'new.staff' });
    pending.complete();
    fixture.detectChanges();
    expect(page.textContent).toContain('Akaun new.staff berjaya dicipta');
    expect((page.querySelector('#new-password') as HTMLInputElement).value).toBe('');
    expect((page.querySelector('#confirm-password') as HTMLInputElement).value).toBe('');
  });

  it('explains duplicate usernames/emails and clears passwords after failure', async () => {
    const { api, page, fillForm, submit } = await setup();
    api.createUser.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    fillForm(); submit();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('sudah digunakan');
    expect((page.querySelector('#new-password') as HTMLInputElement).value).toBe('');
  });

  it.each([false, true])('respects confirmation choice %s for deactivation', async (confirmed) => {
    const { api, page, fixture } = await setup();
    vi.spyOn(window, 'confirm').mockReturnValue(confirmed);
    (page.querySelector('tbody button') as HTMLButtonElement).click();
    fixture.detectChanges();
    if (confirmed) {
      expect(api.setActive).toHaveBeenCalledWith(2, false);
      expect(page.textContent).toContain('Tidak aktif');
    } else {
      expect(api.setActive).not.toHaveBeenCalled();
    }
  });
});
