import {describe, expect, it} from 'vitest';
import {
  isAuthRoute,
  isProtectedRoute,
  parseAppRoute,
  ROUTE_TO_TAB,
  TAB_TO_ROUTE,
} from '../routing';

describe('routing utilities', () => {
  it('parses known routes and trims trailing slashes', () => {
    expect(parseAppRoute('/signin')).toBe('/signin');
    expect(parseAppRoute('/signup/')).toBe('/signup');
    expect(parseAppRoute('/studio')).toBe('/studio');
    expect(parseAppRoute('/redesign/')).toBe('/redesign');
    expect(parseAppRoute('/cards')).toBe('/cards');
    expect(parseAppRoute('/print/')).toBe('/print');
    expect(parseAppRoute('/')).toBe('/studio');
    expect(parseAppRoute('/unknown-path')).toBe('/studio');
  });

  it('classifies auth vs protected routes accurately', () => {
    expect(isAuthRoute('/signin')).toBe(true);
    expect(isAuthRoute('/signup')).toBe(true);
    expect(isAuthRoute('/studio')).toBe(false);

    expect(isProtectedRoute('/studio')).toBe(true);
    expect(isProtectedRoute('/redesign')).toBe(true);
    expect(isProtectedRoute('/cards')).toBe(true);
    expect(isProtectedRoute('/print')).toBe(true);
    expect(isProtectedRoute('/signin')).toBe(false);
  });

  it('keeps TAB_TO_ROUTE and ROUTE_TO_TAB bijective', () => {
    for (const [tab, route] of Object.entries(TAB_TO_ROUTE)) {
      expect(ROUTE_TO_TAB[route]).toBe(tab);
    }
  });
});
