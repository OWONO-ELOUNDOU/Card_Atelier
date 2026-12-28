import {describe, expect, it} from 'vitest';
import {
  buildPublicCardPath,
  extractPublicCardId,
  isAuthRoute,
  isProtectedRoute,
  isPublicCardRoute,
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
    expect(parseAppRoute('/c/marie-dupont-a1b2c3')).toBe('/c/marie-dupont-a1b2c3');
    expect(parseAppRoute('/c/marie-dupont-a1b2c3/')).toBe('/c/marie-dupont-a1b2c3');
    expect(parseAppRoute('/')).toBe('/studio');
    expect(parseAppRoute('/unknown-path')).toBe('/studio');
  });

  it('validates public card shareId extraction strictly', () => {
    expect(extractPublicCardId('/c/jean-martin-9x2k')).toBe('jean-martin-9x2k');
    expect(extractPublicCardId('/c/ab')).toBeNull();
    expect(extractPublicCardId('/c/bad/../path')).toBeNull();
    expect(extractPublicCardId('/c/<script>')).toBeNull();
    expect(buildPublicCardPath('jean-9x2k')).toBe('/c/jean-9x2k');
  });

  it('classifies auth, public card, and protected routes accurately', () => {
    expect(isAuthRoute('/signin')).toBe(true);
    expect(isAuthRoute('/signup')).toBe(true);
    expect(isAuthRoute('/studio')).toBe(false);

    expect(isPublicCardRoute('/c/marie-a1b2')).toBe(true);
    expect(isPublicCardRoute('/studio')).toBe(false);

    expect(isProtectedRoute('/studio')).toBe(true);
    expect(isProtectedRoute('/redesign')).toBe(true);
    expect(isProtectedRoute('/cards')).toBe(true);
    expect(isProtectedRoute('/print')).toBe(true);
    expect(isProtectedRoute('/signin')).toBe(false);
    expect(isProtectedRoute('/c/marie-a1b2')).toBe(false);
  });

  it('keeps TAB_TO_ROUTE and ROUTE_TO_TAB bijective', () => {
    for (const [tab, route] of Object.entries(TAB_TO_ROUTE)) {
      expect(ROUTE_TO_TAB[route]).toBe(tab);
    }
  });
});
