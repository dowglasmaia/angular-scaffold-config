import { Routes } from '@angular/router';

export const __FEATURE_CONSTANT___ROUTES: Routes = [
  {
    path: '',
    title: '__FEATURE_TITLE__',
    loadComponent: () => import('./pages/__FEATURE_NAME__-page').then((m) => m.__FEATURE_CLASS__Page),
  },
];
