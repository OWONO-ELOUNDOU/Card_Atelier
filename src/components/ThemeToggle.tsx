import React from 'react';
import {Moon, Sun} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import {useLanguage} from '../i18n/LanguageContext';
import {useTheme} from '../theme/ThemeContext';

/**
 * Accessible dedicated sliding switch for toggling Card Atelier's
 * workspace UI between Light and Dark mode.
 */
export const ThemeToggle: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const {isDark, toggleTheme} = useTheme();
  const {t} = useLanguage();

  const label = isDark ? t.themeToggleToLight : t.themeToggleToDark;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      onClick={toggleTheme}
      className={`relative inline-flex h-8 w-14 items-center rounded-lg border p-0.5 transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E2D2A] ${
        isDark
          ? 'bg-[#20252A] border-[#3A434C]'
          : 'bg-[#EAECEF] border-[#DCE0E5]'
      }`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-between px-1.5 pointer-events-none"
      >
        <Sun
          className={`w-3.5 h-3.5 transition-colors ${
            isDark ? 'text-[#6B747D]' : 'text-[#1E2D2A]'
          }`}
        />
        <Moon
          className={`w-3.5 h-3.5 transition-colors ${
            isDark ? 'text-[#9AC4B6]' : 'text-[#6B747D]'
          }`}
        />
      </span>

      <motion.span
        aria-hidden="true"
        layout={false}
        animate={{x: isDark ? 24 : 0}}
        transition={
          prefersReducedMotion
            ? {duration: 0}
            : {type: 'spring', stiffness: 520, damping: 34}
        }
        className={`relative z-10 inline-flex h-6.5 w-6.5 items-center justify-center rounded-md shadow-xs border ${
          isDark
            ? 'bg-[#111417] border-[#4D7368] text-[#9AC4B6]'
            : 'bg-white border-[#D5DBE1] text-[#1E2D2A]'
        }`}
      >
        {isDark ? (
          <Moon className="w-3.5 h-3.5" aria-hidden="true" />
        ) : (
          <Sun className="w-3.5 h-3.5" aria-hidden="true" />
        )}
      </motion.span>
    </button>
  );
};
