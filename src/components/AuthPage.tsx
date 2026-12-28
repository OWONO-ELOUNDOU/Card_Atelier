import React, {useEffect, useState} from 'react';
import {ArrowRight, Eye, EyeOff, Globe, Lock, Mail, User as UserIcon} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {CARD_DIMENSIONS, CURATED_PALETTES, STARTER_PRESETS} from '../data/palettes';
import {useLanguage} from '../i18n/LanguageContext';
import {
  formatFirebaseAuthError,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../services/firebaseService';
import {BusinessCardBack} from './BusinessCardBack';
import {BusinessCardFront} from './BusinessCardFront';
import {type ProtectedAppRoute, ROUTE_LABELS} from '../utils/routing';

interface AuthPageProps {
  mode: 'signin' | 'signup';
  redirectedFrom?: ProtectedAppRoute | null;
  onSwitchMode: (mode: 'signin' | 'signup') => void;
}

/**
 * Dedicated Sign-In and Sign-Up page enforcing route protection for unauthenticated visitors.
 * Supports Email & Password sign-in, Full Name + Email + Password sign-up, password reset,
 * and one-click Google Authentication.
 */
export const AuthPage: React.FC<AuthPageProps> = ({
  mode,
  redirectedFrom,
  onSwitchMode,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const {locale, toggleLocale, t} = useLanguage();
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      setCooldownSeconds(0);
      return;
    }
    const updateTimer = () => {
      const remaining = Math.ceil((cooldownUntil - Date.now()) / 1000);
      setCooldownSeconds(remaining > 0 ? remaining : 0);
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 500);
    return () => window.clearInterval(id);
  }, [cooldownUntil]);

  const previewConfig = STARTER_PRESETS[0];
  const previewPalette = CURATED_PALETTES[0];
  const previewDimension = CARD_DIMENSIONS[0];

  const handleTabSwitch = (nextMode: 'signin' | 'signup') => {
    setErrorMsg(null);
    setInfoMsg(null);
    onSwitchMode(nextMode);
  };

  const registerFailure = (message: string) => {
    const nextCount = failedAttempts + 1;
    setFailedAttempts(nextCount);
    if (nextCount >= 3) {
      const waitSec = Math.min(30, 5 * Math.pow(2, nextCount - 3));
      setCooldownUntil(Date.now() + waitSec * 1000);
    }
    setErrorMsg(message);
  };

  const handleGoogleAuth = async () => {
    if (cooldownSeconds > 0) {
      setErrorMsg(t.authWaitSeconds(cooldownSeconds));
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await signInWithGoogle();
      setFailedAttempts(0);
    } catch (err) {
      registerFailure(formatFirebaseAuthError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot.trim().length > 0) {
      setErrorMsg('Request blocked by automated submission protection.');
      return;
    }
    if (cooldownSeconds > 0) {
      setErrorMsg(t.authWaitSeconds(cooldownSeconds));
      return;
    }

    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      if (mode === 'signup') {
        if (!fullName.trim()) {
          setErrorMsg(t.acctErrFullName);
          setIsBusy(false);
          return;
        }
        if (password.length < 8) {
          setErrorMsg(t.acctErrWeakPw);
          setIsBusy(false);
          return;
        }
        await signUpWithEmail(fullName, businessName, email, password);
        setFailedAttempts(0);
        setInfoMsg(t.acctSignupSuccess);
      } else {
        await signInWithEmail(email, password);
        setFailedAttempts(0);
      }
    } catch (err) {
      registerFailure(formatFirebaseAuthError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleResetPassword = async () => {
    if (cooldownSeconds > 0) {
      setErrorMsg(t.authWaitSeconds(cooldownSeconds));
      return;
    }
    if (!email.trim()) {
      setErrorMsg(t.acctErrEnterEmailReset);
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await sendPasswordReset(email);
      setInfoMsg(t.acctPwResetSent(email.trim()));
    } catch (err) {
      registerFailure(formatFirebaseAuthError(err));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#171A1D] flex flex-col">
      {/* Minimal Header */}
      <header className="border-b border-[#E2E6EA] bg-[#F6F7F8]">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-semibold tracking-tight text-[#171A1D] whitespace-nowrap shrink-0">
            Card Atelier
          </span>

          <div className="flex items-center gap-5 text-sm font-medium">
            <button
              type="button"
              onClick={toggleLocale}
              aria-label={locale === 'en' ? 'Passer en français' : 'Switch to English'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{locale === 'en' ? 'FR' : 'EN'}</span>
            </button>

            {(
              [
                {id: 'signin', label: t.authSignInTab},
                {id: 'signup', label: t.authSignUpTab},
              ] as const
            ).map((item) => {
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabSwitch(item.id)}
                  className={`relative whitespace-nowrap shrink-0 cursor-pointer py-1.5 transition-colors ${
                    active
                      ? 'text-[#171A1D]'
                      : 'text-[#5A626A] hover:text-[#171A1D]'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <motion.span
                      layoutId="auth-header-underline"
                      transition={
                        prefersReducedMotion
                          ? {duration: 0}
                          : {type: 'spring', stiffness: 420, damping: 34}
                      }
                      className="nav-active-indicator absolute left-0 right-0 -bottom-px h-0.5 bg-[#1E2D2A] rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Split Auth Workspace */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        {/* Left Column: Product Showcase */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          <div className="max-w-lg">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#171A1D] [text-wrap:balance]">
              {t.authHeroTitle}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#5A626A] leading-relaxed">
              {t.authHeroDesc}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
            <motion.div
              initial={prefersReducedMotion ? false : {opacity: 0, y: 12}}
              animate={{opacity: 1, y: 0}}
              whileHover={prefersReducedMotion ? undefined : {y: -3}}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.24,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="rounded-xl overflow-hidden border border-black/8 shadow-[0_14px_32px_-12px_rgba(18,24,28,0.16)]"
            >
              <BusinessCardFront
                config={previewConfig}
                palette={previewPalette}
                dimension={previewDimension}
              />
            </motion.div>
            <motion.div
              initial={prefersReducedMotion ? false : {opacity: 0, y: 12}}
              animate={{opacity: 1, y: 0}}
              whileHover={prefersReducedMotion ? undefined : {y: -3}}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.24,
                delay: prefersReducedMotion ? 0 : 0.07,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="rounded-xl overflow-hidden border border-black/8 shadow-[0_14px_32px_-12px_rgba(18,24,28,0.16)]"
            >
              <BusinessCardBack
                config={previewConfig}
                palette={previewPalette}
                dimension={previewDimension}
              />
            </motion.div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#5A626A]">
            <span>{t.authHeroFormats}</span>
            <span aria-hidden="true">·</span>
            <span>{t.authHeroExports}</span>
            <span aria-hidden="true">·</span>
            <span>{t.authHeroLibrary}</span>
          </div>
        </div>

        {/* Right Column: Sign In / Sign Up Card */}
        <div className="lg:col-span-6 flex justify-center lg:justify-end">
          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, y: 10}}
            animate={{opacity: 1, y: 0}}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.22,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="w-full max-w-md bg-white border border-[#E2E6EA] rounded-2xl p-6 sm:p-8 flex flex-col gap-5"
          >
            {redirectedFrom && (
              <div className="flex items-center gap-2.5 rounded-lg border border-[#DCE0E5] bg-[#F6F7F8] px-3 py-2 text-xs text-[#3D444B]">
                <Lock className="w-3.5 h-3.5 text-[#1E2D2A] shrink-0" aria-hidden="true" />
                <span>
                  {t.authRedirectPrefix}{' '}
                  <strong className="font-semibold text-[#171A1D]">
                    {ROUTE_LABELS[redirectedFrom]}
                  </strong>
                  .
                </span>
              </div>
            )}
            {/* Segmented Mode Switcher */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]"
            >
              {(
                [
                  {id: 'signin', label: t.acctSignIn},
                  {id: 'signup', label: t.acctCreateAccount},
                ] as const
              ).map((tab) => {
                const isSelected = mode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleTabSwitch(tab.id)}
                    className={`relative px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      isSelected
                        ? 'text-[#171A1D]'
                        : 'text-[#5A626A] hover:text-[#171A1D]'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="auth-mode-pill"
                        transition={
                          prefersReducedMotion
                            ? {duration: 0}
                            : {type: 'spring', stiffness: 420, damping: 34}
                        }
                        className="absolute inset-0 bg-white rounded-md shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={mode}
                initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
                animate={{opacity: 1, y: 0}}
                exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
                transition={{duration: prefersReducedMotion ? 0 : 0.16}}
                className="flex flex-col gap-4"
              >
                <div>
                  <h2 className="font-display text-xl font-semibold tracking-tight text-[#171A1D]">
                    {mode === 'signin'
                      ? t.authSignInHeading
                      : t.authSignUpHeading}
                  </h2>
                  <p className="mt-1 text-xs text-[#5A626A]">
                    {mode === 'signin' ? t.authSignInSub : t.authSignUpSub}
                  </p>
                </div>

                {/* Email & Password Form */}
                <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
                  {/* Anti-bot honeypot field (hidden from human visitors) */}
                  <div className="sr-only" aria-hidden="true">
                    <label>
                      Leave this field empty
                      <input
                        type="text"
                        name="website_confirm"
                        tabIndex={-1}
                        autoComplete="off"
                        value={honeypot}
                        onChange={(e) => setHoneypot(e.target.value)}
                      />
                    </label>
                  </div>
                  {mode === 'signup' && (
                    <>
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-medium text-[#3D444B]">
                          {t.acctFullName}
                        </span>
                        <div className="relative">
                          <UserIcon
                            className="w-3.5 h-3.5 text-[#6B747D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                          />
                          <input
                            type="text"
                            required
                            maxLength={80}
                            autoComplete="name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder={t.acctFullName}
                            className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] pl-9 pr-3 py-2.5 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                          />
                        </div>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-medium text-[#3D444B]">
                          {t.acctCompanyOptional}
                        </span>
                        <input
                          type="text"
                          maxLength={80}
                          autoComplete="organization"
                          value={businessName}
                          onChange={(e) => setBusinessName(e.target.value)}
                          placeholder="Studio"
                          className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2.5 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                        />
                      </label>
                    </>
                  )}

                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-[#3D444B]">
                      {t.acctEmailAddress}
                    </span>
                    <div className="relative">
                      <Mail
                        className="w-3.5 h-3.5 text-[#6B747D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="email"
                        required
                        maxLength={120}
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@company.com"
                        className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] pl-9 pr-3 py-2.5 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                      />
                    </div>
                  </label>

                  <label className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#3D444B]">
                        {t.acctPassword}
                      </span>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={handleResetPassword}
                          className="text-[11px] font-medium text-[#5A626A] hover:text-[#171A1D] transition-colors cursor-pointer"
                        >
                          {t.acctForgotPw}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock
                        className="w-3.5 h-3.5 text-[#6B747D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={mode === 'signup' ? 8 : 6}
                        autoComplete={
                          mode === 'signup' ? 'new-password' : 'current-password'
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          mode === 'signup'
                            ? t.acctPwPlaceholderSignup
                            : t.acctPwPlaceholderSignin
                        }
                        className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] pl-9 pr-9 py-2.5 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? t.acctHidePw : t.acctShowPw}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B747D] hover:text-[#171A1D] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </label>

                  {errorMsg && (
                    <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-2.5 leading-relaxed">
                      {errorMsg}
                    </p>
                  )}

                  {infoMsg && (
                    <p className="text-xs text-[#1E2D2A] bg-[#EEF2EF] border border-[#D6E0DC] rounded-lg p-2.5 leading-relaxed">
                      {infoMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isBusy || cooldownSeconds > 0}
                    className="mt-1 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <span>
                      {cooldownSeconds > 0
                        ? t.authWaitSeconds(cooldownSeconds)
                        : isBusy
                          ? t.acctPleaseWait
                          : mode === 'signup'
                            ? t.acctCreateAccount
                            : t.acctSignIn}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </form>

                {/* Divider */}
                <div className="flex items-center gap-3 text-[11px] text-[#6B747D]">
                  <div className="h-px flex-1 bg-[#E6E9ED]" />
                  <span>{t.authOrContinueWith}</span>
                  <div className="h-px flex-1 bg-[#E6E9ED]" />
                </div>

                {/* Google Sign-In Option */}
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleGoogleAuth}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-semibold text-[#171A1D] hover:bg-[#F6F7F8] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>{t.acctContinueGoogle}</span>
                </button>

                {/* Switch Link */}
                <p className="text-center text-xs text-[#5A626A] pt-1">
                  {mode === 'signin' ? (
                    <>
                      {t.authNeedAccount}{' '}
                      <button
                        type="button"
                        onClick={() => handleTabSwitch('signup')}
                        className="font-semibold text-[#1E2D2A] hover:underline cursor-pointer"
                      >
                        {t.authSignUpLink}
                      </button>
                    </>
                  ) : (
                    <>
                      {t.authAlreadyRegistered}{' '}
                      <button
                        type="button"
                        onClick={() => handleTabSwitch('signin')}
                        className="font-semibold text-[#1E2D2A] hover:underline cursor-pointer"
                      >
                        {t.authSignInLink}
                      </button>
                    </>
                  )}
                </p>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </div>
      </main>
    </div>
  );
};
