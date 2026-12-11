import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';
import { Role } from '../models/role.enum';
import { AuthService } from '../services/auth.service';
import { NotificationService } from '../services/notification.service';

/**
 * Autorización por rol (canActivate).
 * Si el rol no está permitido: avisa al usuario y lo redirige a su página de inicio.
 */
export const roleGuard =
  (allowedRoles: readonly Role[]): CanActivateFn =>
  (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const notifications = inject(NotificationService);

    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    }
    if (auth.hasRole(allowedRoles)) {
      return true;
    }
    notifications.warning('No tienes permisos para acceder a esa sección.');
    return router.parseUrl(auth.homeUrl());
  };

/**
 * Carga dinámica según el rol (canMatch): la ruta solo "coincide" si el rol está permitido,
 * lo que permite cargar un componente distinto para cada tipo de usuario en la misma URL.
 */
export const roleMatch =
  (allowedRoles: readonly Role[]): CanMatchFn =>
  () =>
    inject(AuthService).hasRole(allowedRoles);

/** Redirige la raíz "/" a la página de inicio del rol autenticado. */
export const homeRedirectGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return inject(Router).parseUrl(auth.homeUrl());
};
