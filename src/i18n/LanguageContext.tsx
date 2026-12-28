import React, {createContext, useCallback, useContext, useMemo, useState} from 'react';
import {
  type AppLocale,
  getInitialLocale,
  persistLocale,
  type Translations,
  TRANSLATIONS,
} from './translations';

interface LanguageContextValue {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  toggleLocale: () => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

/**
 * Provides runtime EN/FR localization persisted in localStorage across
 * both protected studio views and public shared digital cards.
 */
export const LanguageProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [locale, setLocaleState] = useState<AppLocale>(() => getInitialLocale());

  const setLocale = useCallback((next: AppLocale) => {
    setLocaleState(next);
    persistLocale(next);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = next;
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'en' ? 'fr' : 'en');
  }, [locale, setLocale]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      t: TRANSLATIONS[locale],
    }),
    [locale, setLocale, toggleLocale],
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}
