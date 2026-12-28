import type {WorkspaceTab} from '../types/card';

export type PublicCardRoute = `/c/${string}`;

export type AppRoute =
  | '/signin'
  | '/signup'
  | '/studio'
  | '/redesign'
  | '/cards'
  | '/print'
  | PublicCardRoute;

export type ProtectedAppRoute =
  | '/studio'
  | '/redesign'
  | '/cards'
  | '/print';

const SAFE_SHARE_ID_REGEX = /^[a-zA-Z0-9_-]{3,80}$/;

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
 * Extracts a validated shareId when pathname matches `/c/:shareId`.
 */
export function extractPublicCardId(pathname: string): string | null {
  const clean = pathname.replace(/\/+$/, '');
  if (!clean.startsWith('/c/')) return null;
  const candidate = clean.slice(3);
  return SAFE_SHARE_ID_REGEX.test(candidate) ? candidate : null;
}

/**
 * Builds the canonical relative path for a published digital card.
 */
export function buildPublicCardPath(shareId: string): PublicCardRoute {
  return `/c/${shareId}`;
}

/**
 * Normalizes window.location.pathname into a known AppRoute.
 */
export function parseAppRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const shareId = extractPublicCardId(clean);
  if (shareId) {
    return `/c/${shareId}`;
  }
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

export function isPublicCardRoute(route: AppRoute): route is PublicCardRoute {
  return route.startsWith('/c/');
}

export function isProtectedRoute(route: AppRoute): route is ProtectedAppRoute {
  return !isAuthRoute(route) && !isPublicCardRoute(route);
}
