import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { API_URL } from '../config/api.config';
import { AuthService } from '../services/auth.service';
import { isTokenExpired } from '../utils/jwt.util';

/**
 * Agrega automáticamente el encabezado `Authorization: Bearer <token>` a cada petición a la API.
 * Si el token ya venció, ni siquiera envía la petición: genera un error 401 que el
 * errorInterceptor convierte en cierre de sesión.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const apiUrl = inject(API_URL);
  const token = auth.token();

  const isApiRequest = request.url.startsWith(apiUrl);
  const isLoginRequest = request.url.endsWith('/auth/login');
  if (!token || !isApiRequest || isLoginRequest) {
    return next(request);
  }

  if (isTokenExpired(token)) {
    return throwError(
      () =>
        new HttpErrorResponse({
          status: 401,
          statusText: 'Unauthorized',
          url: request.url,
          error: { message: 'Tu sesión ha expirado.' },
        }),
    );
  }

  return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
