import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'feed' },
  { path: 'feed', title: 'ScrollWise', loadComponent: () => import('./features/feed').then((m) => m.FeedPage) },
  { path: 'creators', title: 'ScrollWise', loadComponent: () => import('./features/creators').then((m) => m.CreatorsPage) },
  { path: 'library', title: 'ScrollWise', loadComponent: () => import('./features/library').then((m) => m.LibraryPage) },
  { path: 'settings', title: 'ScrollWise', loadComponent: () => import('./features/settings').then((m) => m.SettingsPage) },
  { path: '**', redirectTo: 'feed' },
];
