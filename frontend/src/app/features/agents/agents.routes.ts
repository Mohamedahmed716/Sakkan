import { Routes } from '@angular/router';

export const AGENTS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./agents-directory/agents-directory.component').then(
        (m) => m.AgentsDirectoryComponent,
      ),
  },
  {
    path: ':id',
    loadComponent: () =>
      import('./agent-profile/agent-profile.component').then((m) => m.AgentProfileComponent),
  },
];
