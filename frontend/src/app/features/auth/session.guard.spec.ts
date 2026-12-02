import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, type ActivatedRouteSnapshot, type RouterStateSnapshot, type UrlTree } from '@angular/router';
import { firstValueFrom, of, type Observable } from 'rxjs';
import { bookingAccessGuard } from './session.guard';
import { AuthApi } from './auth-api';

describe('booking access', () => {
  it.each([[null, '/login'], [{ mustChangePassword: true }, '/change-password'], [{ mustChangePassword: false }, true]])('checks %j', async (user, expected) => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthApi, useValue: { restoreSession: () => of(user) } }] });
    const result = await firstValueFrom(TestBed.runInInjectionContext(() => bookingAccessGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)) as Observable<boolean | UrlTree>);
    expect(typeof result === 'boolean' ? result : TestBed.inject(Router).serializeUrl(result)).toBe(expected);
  });
});
