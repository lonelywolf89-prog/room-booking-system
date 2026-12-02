import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { map } from 'rxjs';
import { AuthApi } from './auth-api';

export const signedInGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthApi).restoreSession().pipe(map(user => user ? true : router.createUrlTree(['/login'])));
};

export const bookingAccessGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthApi).restoreSession().pipe(map(user => {
    if (!user) return router.createUrlTree(['/login']);
    return user.mustChangePassword ? router.createUrlTree(['/change-password']) : true;
  }));
};
