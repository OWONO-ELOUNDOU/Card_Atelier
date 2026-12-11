import React, {useEffect, useState} from 'react';
import {ArrowRight, Eye, EyeOff, Lock, Mail, User as UserIcon} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {CARD_DIMENSIONS, CURATED_PALETTES, STARTER_PRESETS} from '../data/palettes';
import {
  ensureUserProfile,
  formatFirebaseAuthError,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../services/firebaseService';
import {sendEmailNotification} from '../services/notificationService';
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
      setErrorMsg(`Please wait ${cooldownSeconds}s before trying again.`);
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const {user, isNewUser} = await signInWithGoogle();
      setFailedAttempts(0);
      const profile = user.emailVerified ? await ensureUserProfile(user) : null;
      if (profile?.emailNotificationsEnabled !== false) {
        void sendEmailNotification(user, {
          eventType: isNewUser ? 'signup' : 'signin',
          displayName: profile?.displayName || user.displayName || undefined,
        });
      }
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
      setErrorMsg(`Too many attempts. Please wait ${cooldownSeconds}s before retrying.`);
      return;
    }

    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      if (mode === 'signup') {
        if (!fullName.trim()) {
          setErrorMsg('Please enter your full name.');
          setIsBusy(false);
          return;
        }
        if (password.length < 8) {
          setErrorMsg('Password must contain at least 8 characters.');
          setIsBusy(false);
          return;
        }
        const createdUser = await signUpWithEmail(
          fullName,
          businessName,
          email,
          password,
        );
        setFailedAttempts(0);
        void sendEmailNotification(createdUser, {
          eventType: 'signup',
          displayName: fullName,
        });
        setInfoMsg(
          'Account created. Check your inbox for a verification link to enable cloud synchronization.',
        );
      } else {
        const signedInUser = await signInWithEmail(email, password);
        setFailedAttempts(0);
        const profile = signedInUser.emailVerified
          ? await ensureUserProfile(signedInUser)
          : null;
        if (profile?.emailNotificationsEnabled !== false) {
          void sendEmailNotification(signedInUser, {
            eventType: 'signin',
            displayName:
              profile?.displayName || signedInUser.displayName || undefined,
          });
        }
      }
    } catch (err) {
      registerFailure(formatFirebaseAuthError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleResetPassword = async () => {
    if (cooldownSeconds > 0) {
      setErrorMsg(`Please wait ${cooldownSeconds}s before requesting another reset.`);
      return;
    }
    if (!email.trim()) {
      setErrorMsg('Enter your email address above to receive password reset instructions.');
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await sendPasswordReset(email);
      setInfoMsg('Password reset link sent to your email address.');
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

          <div className="flex items-center gap-6 text-sm font-medium">
            {(
              [
                {id: 'signin', label: 'Sign In'},
                {id: 'signup', label: 'Sign Up'},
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
                      className="absolute left-0 right-0 -bottom-px h-0.5 bg-[#1E2D2A] rounded-full"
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
              Business Card Design & Print Studio
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#5A626A] leading-relaxed">
              Create minimalist business cards, upload legacy cards for redesign, manage team variations, and export exact-dimension print sheets with live vCard QR codes.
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
            <span>EU · US · Japan · Square Formats</span>
            <span aria-hidden="true">·</span>
            <span>300 DPI PNG & Vector SVG</span>
            <span aria-hidden="true">·</span>
            <span>Cloud Card Library</span>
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
                  Sign in or create an account to access{' '}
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
                  {id: 'signin', label: 'Sign In'},
                  {id: 'signup', label: 'Create Account'},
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
                      ? 'Sign in to your account'
                      : 'Create a new account'}
                  </h2>
                  <p className="mt-1 text-xs text-[#5A626A]">
                    {mode === 'signin'
                      ? 'Access your saved and redesigned business cards.'
                      : 'Set up your profile to create, customize, and sync cards.'}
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
                          Full Name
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
                            placeholder="Hermann Owono"
                            className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] pl-9 pr-3 py-2.5 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                          />
                        </div>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-medium text-[#3D444B]">
                          Company or Business Name (Optional)
                        </span>
                        <input
                          type="text"
                          maxLength={80}
                          autoComplete="organization"
                          value={businessName}
                          onChange={(e) => setBusinessName(e.target.value)}
                          placeholder="Korsa Systems"
                          className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2.5 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                        />
                      </label>
                    </>
                  )}

                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-[#3D444B]">
                      Email Address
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
                        Password
                      </span>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={handleResetPassword}
                          className="text-[11px] font-medium text-[#5A626A] hover:text-[#171A1D] transition-colors cursor-pointer"
                        >
                          Forgot password?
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
                            ? 'Minimum 8 characters'
                            : 'Enter your password'
                        }
                        className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] pl-9 pr-9 py-2.5 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? 'Hide password' : 'Show password'
                        }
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
                        ? `Wait ${cooldownSeconds}s...`
                        : isBusy
                          ? 'Please wait...'
                          : mode === 'signup'
                            ? 'Create Account'
                            : 'Sign In'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </form>

                {/* Divider */}
                <div className="flex items-center gap-3 text-[11px] text-[#6B747D]">
                  <div className="h-px flex-1 bg-[#E6E9ED]" />
                  <span>or continue with</span>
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
                  <span>Continue with Google</span>
                </button>

                {/* Switch Link */}
                <p className="text-center text-xs text-[#5A626A] pt-1">
                  {mode === 'signin' ? (
                    <>
                      Need an account?{' '}
                      <button
                        type="button"
                        onClick={() => handleTabSwitch('signup')}
                        className="font-semibold text-[#1E2D2A] hover:underline cursor-pointer"
                      >
                        Sign up
                      </button>
                    </>
                  ) : (
                    <>
                      Already registered?{' '}
                      <button
                        type="button"
                        onClick={() => handleTabSwitch('signin')}
                        className="font-semibold text-[#1E2D2A] hover:underline cursor-pointer"
                      >
                        Sign in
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
