import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  { path: 'reports', loadComponent: () => import('../reports/admin-reported-listings.component').then((m) => m.AdminReportedListingsComponent), title: 'Reported listings' },
  { path: 'users', loadComponent: () => import('./users/admin-users.component').then((m) => m.AdminUsersComponent), title: 'Manage users' },
  {
    path: '',
    loadComponent: () => import('./admin-page.component').then((m) => m.AdminPageComponent),
    title: 'Sakan',
  },
];
