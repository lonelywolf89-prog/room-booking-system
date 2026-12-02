import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { map } from 'rxjs';
import { AuthApi } from './auth-api';

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthApi);
  const router = inject(Router);
  return auth.restoreSession().pipe(map(user => {
    if (!user) return router.createUrlTree(['/login']);
    if (user.mustChangePassword) return router.createUrlTree(['/change-password']);
    return user.role === 'ADMIN' && !user.mustChangePassword
      ? true
      : router.createUrlTree(['/']);
  }));
};
