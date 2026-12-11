import { Routes } from '@angular/router';

export const COURSES_ROUTES: Routes = [
  {
    path: '',
    title: 'Gestión de cursos',
    loadComponent: () => import('./course-list/course-list.component').then((m) => m.CourseListComponent),
  },
  {
    path: ':id',
    title: 'Detalle del curso',
    loadComponent: () => import('./course-detail/course-detail.component').then((m) => m.CourseDetailComponent),
  },
];
