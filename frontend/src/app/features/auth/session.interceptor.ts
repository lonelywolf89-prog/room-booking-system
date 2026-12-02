import type { HttpInterceptorFn } from '@angular/common/http';

export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  const apiOrigin = 'http://localhost:3000';
  return next(request.url.startsWith(apiOrigin + '/')
    ? request.clone({ withCredentials: true })
    : request);
};
