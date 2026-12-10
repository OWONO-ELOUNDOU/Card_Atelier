import type {WorkspaceTab} from '../types/card';

export type AppRoute =
  | '/signin'
  | '/signup'
  | '/studio'
  | '/redesign'
  | '/cards'
  | '/print';

export type ProtectedAppRoute = Exclude<AppRoute, '/signin' | '/signup'>;

export const TAB_TO_ROUTE: Record<WorkspaceTab, ProtectedAppRoute> = {
  studio: '/studio',
  redesign: '/redesign',
  library: '/cards',
  print: '/print',
};

export const ROUTE_TO_TAB: Partial<Record<AppRoute, WorkspaceTab>> = {
  '/studio': 'studio',
  '/redesign': 'redesign',
  '/cards': 'library',
  '/print': 'print',
};

export const ROUTE_LABELS: Record<ProtectedAppRoute, string> = {
  '/studio': 'Design Studio',
  '/redesign': 'Upload & Redesign',
  '/cards': 'Card Manager',
  '/print': 'Print & Export',
};

/**
 * Normalizes window.location.pathname into a known AppRoute.
 */
export function parseAppRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  switch (clean) {
    case '/signin':
      return '/signin';
    case '/signup':
      return '/signup';
    case '/redesign':
      return '/redesign';
    case '/cards':
      return '/cards';
    case '/print':
      return '/print';
    case '/studio':
    default:
      return '/studio';
  }
}

export function isAuthRoute(route: AppRoute): boolean {
  return route === '/signin' || route === '/signup';
}

export function isProtectedRoute(route: AppRoute): route is ProtectedAppRoute {
  return !isAuthRoute(route);
}
