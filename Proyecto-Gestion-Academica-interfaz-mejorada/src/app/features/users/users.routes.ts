import { Routes } from '@angular/router';

export const USERS_ROUTES: Routes = [
  {
    path: '',
    title: 'Gestión de usuarios',
    loadComponent: () => import('./user-list/user-list.component').then((m) => m.UserListComponent),
  },
];
