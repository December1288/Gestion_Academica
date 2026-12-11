import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';

function describeError(error: HttpErrorResponse): string {
  if (error.status === 0) {
    return 'No se pudo conectar con el servidor. Verifica que la API esté en ejecución (npm run api).';
  }
  const serverMessage = (error.error as { message?: string } | null)?.message;
  if (serverMessage) {
    return serverMessage;
  }
  switch (error.status) {
    case 404:
      return 'El recurso solicitado no existe.';
    case 500:
      return 'Error interno del servidor. Inténtalo más tarde.';
    default:
      return `Ocurrió un error inesperado (código ${error.status}).`;
  }
}

/**
 * Manejo global de errores HTTP:
 *  - 401 (fuera del login): token vencido o inválido -> cierra la sesión y envía al login.
 *  - 403: sin permisos -> avisa y muestra la página de acceso denegado.
 *  - resto: muestra un mensaje al usuario.
 * Siempre vuelve a lanzar el error para que cada componente pueda reaccionar (por ejemplo, quitar el "cargando").
 */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const notifications = inject(NotificationService);
  const isLoginRequest = request.url.endsWith('/auth/login');

  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        if (error.status === 401 && !isLoginRequest) {
          auth.expireSession();
        } else if (error.status === 403 && !isLoginRequest) {
          notifications.error(describeError(error));
          void router.navigate(['/acceso-denegado']);
        } else if (!(isLoginRequest && error.status === 401)) {
          notifications.error(describeError(error));
        }
      }
      return throwError(() => error);
    }),
  );
};
