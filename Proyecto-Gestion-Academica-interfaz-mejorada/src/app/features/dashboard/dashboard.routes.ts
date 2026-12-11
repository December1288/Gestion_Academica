import { Routes } from '@angular/router';
import { Role } from '../../core/models/role.enum';
import { roleMatch } from '../../core/guards/role.guard';

/**
 * Carga dinámica de componentes según el tipo de usuario:
 * la misma URL (/dashboard) muestra un panel distinto para cada rol gracias a canMatch.
 */
export const DASHBOARD_ROUTES: Routes = [
  {
    path: '',
    canMatch: [roleMatch([Role.Admin])],
    loadComponent: () =>
      import('./admin-dashboard/admin-dashboard.component').then((m) => m.AdminDashboardComponent),
  },
  {
    path: '',
    canMatch: [roleMatch([Role.Profesor])],
    loadComponent: () =>
      import('./teacher-dashboard/teacher-dashboard.component').then((m) => m.TeacherDashboardComponent),
  },
  {
    path: '',
    canMatch: [roleMatch([Role.Estudiante])],
    loadComponent: () =>
      import('./student-dashboard/student-dashboard.component').then((m) => m.StudentDashboardComponent),
  },
];
