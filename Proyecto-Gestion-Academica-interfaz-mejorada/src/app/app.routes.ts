import { Routes } from '@angular/router';
import { PERMISSIONS } from './core/constants/permissions';
import { Role } from './core/models/role.enum';
import { authGuard } from './core/guards/auth.guard';
import { loginGuard } from './core/guards/login.guard';
import { homeRedirectGuard, roleGuard } from './core/guards/role.guard';

/**
 * Mapa de navegación
 *
 *  /login ............ pública (loginGuard: si ya hay sesión, redirige al inicio del rol)
 *  /                   privada (authGuard) -> layout con menú
 *    /dashboard ...... cualquier rol; carga un panel distinto según el rol
 *    /courses ........ admin y profesor (roleGuard)
 *    /courses/:id .... detalle del curso (ruta con parámetro)
 *    /users .......... solo admin (roleGuard)
 *    /acceso-denegado  sin permisos (403)
 *  **  ............... página 404
 *
 * Cada módulo funcional tiene su propio archivo de rutas y se carga de forma diferida (lazy loading).
 */
export const routes: Routes = [
  {
    path: 'login',
    title: 'Iniciar sesión',
    canActivate: [loginGuard],
    loadChildren: () => import('./features/auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', canActivate: [homeRedirectGuard], children: [] },
      {
        path: 'dashboard',
        title: 'Panel general',
        loadChildren: () => import('./features/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES),
      },
      {
        path: 'courses',
        canActivate: [roleGuard(PERMISSIONS.courses)],
        loadChildren: () => import('./features/courses/courses.routes').then((m) => m.COURSES_ROUTES),
      },
      {
        path: 'users',
        canActivate: [roleGuard(PERMISSIONS.users)],
        loadChildren: () => import('./features/users/users.routes').then((m) => m.USERS_ROUTES),
      },
      ...['roles','usuarios','docentes','alumnos','secciones','matriculas','cursos','notas'].map((table) => ({ path: `academic/${table}`, canActivate: [roleGuard(PERMISSIONS.users)], loadComponent: () => import('./features/academic/academic-page.component').then(m => m.AcademicPageComponent), data: { table } })),
      { path: 'grades', canActivate: [roleGuard([Role.Admin, Role.Profesor])], loadComponent: () => import('./features/academic/academic-page.component').then(m => m.AcademicPageComponent), data: { table: 'notas' } },
      { path: 'my-courses', canActivate: [roleGuard([Role.Estudiante])], loadComponent: () => import('./features/academic/academic-page.component').then(m => m.AcademicPageComponent), data: { table: 'consultaCursos' } },
      { path: 'my-grades', canActivate: [roleGuard([Role.Estudiante])], loadComponent: () => import('./features/academic/academic-page.component').then(m => m.AcademicPageComponent), data: { table: 'consultaNotas' } },
      {
        path: 'acceso-denegado',
        title: 'Acceso denegado',
        loadComponent: () =>
          import('./features/errors/forbidden/forbidden.component').then((m) => m.ForbiddenComponent),
      },
    ],
  },
  {
    path: '**',
    title: 'Página no encontrada',
    loadComponent: () => import('./features/errors/not-found/not-found.component').then((m) => m.NotFoundComponent),
  },
];
