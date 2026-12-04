import { Routes } from '@angular/router';

export const HOME_ROUTES: Routes = [
  {
    path: '',
    title: '__APP_TITLE__',
    loadComponent: () => import('./pages/home-page').then((m) => m.HomePage),
  },
];
