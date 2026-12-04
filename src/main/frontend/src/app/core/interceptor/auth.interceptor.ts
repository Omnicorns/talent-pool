import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { clearCandidateSession, readCandidateSession } from '../service/api/candidate-session-store';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.includes('/api/talent/')) {
    return next(request);
  }

  const router = inject(Router);
  const token = readCandidateSession()?.accessToken;
  if (token) {
    request = request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
  }

  return next(request).pipe(
    catchError((error) => {
      // Token ditolak (kedaluwarsa atau dicabut): hapus sesi dan minta masuk lagi, lalu kembali ke halaman ini.
      if (token && error instanceof HttpErrorResponse && error.status === 401 && !request.url.includes('/api/talent/auth/')) {
        clearCandidateSession();
        const returnUrl = router.url.split('#')[0];
        router.navigate(['/sign-in'], { queryParams: { returnUrl } });
      }
      return throwError(() => error);
    }),
  );
};
