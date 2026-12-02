import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, type ActivatedRouteSnapshot, type RouterStateSnapshot, type UrlTree } from '@angular/router';
import { firstValueFrom, of, type Observable } from 'rxjs';
import { adminGuard } from './admin.guard';
import { AuthApi } from './auth-api';

describe('admin route guard', () => {
  it.each([
    [null, '/login'],
    [{ role: 'USER', mustChangePassword: false }, '/'],
    [{ role: 'ADMIN', mustChangePassword: true }, '/change-password'],
    [{ role: 'ADMIN', mustChangePassword: false }, true],
  ])('checks the server session for %j', async (user, expected) => {
    TestBed.configureTestingModule({ providers: [
      provideRouter([]), { provide: AuthApi, useValue: { restoreSession: () => of(user) } },
    ] });
    const result = await firstValueFrom(TestBed.runInInjectionContext(() =>
      adminGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as Observable<boolean | UrlTree>);
    expect(typeof result === 'boolean' ? result : TestBed.inject(Router).serializeUrl(result)).toBe(expected);
  });
});
