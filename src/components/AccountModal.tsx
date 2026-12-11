import React, {useEffect, useState} from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  Check,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import type {User} from 'firebase/auth';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {
  deleteUserAccount,
  ensureUserProfile,
  formatFirebaseAuthError,
  refreshCurrentUser,
  resendVerificationEmail,
  sendPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
  updateEmailNotificationPreference,
  updateUserAccountProfile,
} from '../services/firebaseService';
import {sendEmailNotification} from '../services/notificationService';
import type {UserProfileData} from '../types/card';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  profile: UserProfileData | null;
  savedCardsCount: number;
  onProfileUpdated: (next: UserProfileData) => void;
  onBeforeAccountDelete?: () => void;
}

type AuthTab = 'signin' | 'signup';

/**
 * Account management modal handling Firebase Google Sign-In, Email/Password Sign-Up & Sign-In,
 * verification status, profile updates, and Sign-Out.
 */
export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  onClose,
  user,
  profile,
  savedCardsCount,
  onProfileUpdated,
  onBeforeAccountDelete,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [authTab, setAuthTab] = useState<AuthTab>('signin');
  const [displayName, setDisplayName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [emailNotificationsEnabled, setEmailNotificationsEnabled] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletePhrase, setDeletePhrase] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setBusinessName(profile.businessName);
      setEmailNotificationsEnabled(profile.emailNotificationsEnabled !== false);
    } else if (user) {
      setDisplayName(user.displayName ?? '');
      setBusinessName('');
      setEmailNotificationsEnabled(true);
    }
    setShowDeleteConfirm(false);
    setDeletePassword('');
    setDeletePhrase('');
    setErrorMsg(null);
    setInfoMsg(null);
  }, [profile, user, isOpen]);

  const handleGoogleAuth = async () => {
    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const {user: signedUser, isNewUser} = await signInWithGoogle();
      const loadedProfile = signedUser.emailVerified
        ? await ensureUserProfile(signedUser)
        : null;
      if (loadedProfile?.emailNotificationsEnabled !== false) {
        void sendEmailNotification(signedUser, {
          eventType: isNewUser ? 'signup' : 'signin',
          displayName: loadedProfile?.displayName || signedUser.displayName || undefined,
        });
      }
      onClose();
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      if (authTab === 'signup') {
        if (!displayName.trim()) {
          setErrorMsg('Please enter your full name.');
          setIsBusy(false);
          return;
        }
        const createdUser = await signUpWithEmail(
          displayName,
          businessName,
          email,
          password,
        );
        void sendEmailNotification(createdUser, {
          eventType: 'signup',
          displayName,
        });
        setInfoMsg(
          'Account created. A verification link has been sent to your email address to enable cloud sync.',
        );
      } else {
        const signedUser = await signInWithEmail(email, password);
        const loadedProfile = signedUser.emailVerified
          ? await ensureUserProfile(signedUser)
          : null;
        if (loadedProfile?.emailNotificationsEnabled !== false) {
          void sendEmailNotification(signedUser, {
            eventType: 'signin',
            displayName: loadedProfile?.displayName || signedUser.displayName || undefined,
          });
        }
        onClose();
      }
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleResetPassword = async () => {
    if (!email.trim()) {
      setErrorMsg('Enter your email address first to receive a password reset link.');
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await sendPasswordReset(email);
      setInfoMsg('Password reset instructions sent to your email.');
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const updated = await updateUserAccountProfile(
        user,
        displayName,
        businessName,
        emailNotificationsEnabled,
      );
      onProfileUpdated(updated);
      setInfoMsg('Account profile saved.');
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleToggleEmailNotifications = async () => {
    if (!user || isBusy) return;
    const nextValue = !emailNotificationsEnabled;
    setEmailNotificationsEnabled(nextValue);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await updateEmailNotificationPreference(user, nextValue);
      onProfileUpdated({
        uid: user.uid,
        displayName:
          displayName.trim() || profile?.displayName || user.displayName || 'User',
        businessName: businessName.trim() || profile?.businessName || '',
        email: profile?.email || user.email || '',
        emailNotificationsEnabled: nextValue,
      });
      setInfoMsg(
        nextValue
          ? 'Email notifications turned on.'
          : 'Email notifications turned off.',
      );
    } catch (err) {
      setEmailNotificationsEnabled(!nextValue);
      setErrorMsg(formatFirebaseAuthError(err));
    }
  };

  const handleResendVerification = async () => {
    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await resendVerificationEmail();
      setInfoMsg('Verification email sent. Check your inbox and click Refresh Status.');
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const refreshed = await refreshCurrentUser();
      if (refreshed?.emailVerified) {
        setInfoMsg('Email verified. Cloud card sync is active.');
      } else {
        setInfoMsg('Email is not verified yet. Please click the link in your inbox.');
      }
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const handleSignOut = async () => {
    setIsBusy(true);
    setErrorMsg(null);
    try {
      await signOutUser();
      onClose();
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setIsBusy(false);
    }
  };

  const hasPasswordProvider =
    user?.providerData.some((p) => p.providerId === 'password') ?? false;

  const handleDeleteAccount = async () => {
    if (!user) return;
    if (deletePhrase.trim().toUpperCase() !== 'DELETE') {
      setErrorMsg('Type DELETE in the confirmation box to permanently delete your account.');
      return;
    }
    if (hasPasswordProvider && !deletePassword) {
      setErrorMsg('Enter your current password to verify your identity.');
      return;
    }

    setIsBusy(true);
    setErrorMsg(null);
    setInfoMsg(null);
    onBeforeAccountDelete?.();
    try {
      await deleteUserAccount(user, deletePassword);
      onClose();
    } catch (err) {
      setErrorMsg(formatFirebaseAuthError(err));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="account-backdrop"
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: prefersReducedMotion ? 0 : 0.16}}
          className="fixed inset-0 z-50 bg-[#171A1D]/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            key="account-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Account management"
            initial={
              prefersReducedMotion ? {opacity: 1} : {opacity: 0, scale: 0.97, y: 8}
            }
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={
              prefersReducedMotion ? {opacity: 0} : {opacity: 0, scale: 0.97, y: 8}
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 0.18,
              ease: [0.16, 1, 0.3, 1],
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-[#E2E6EA] rounded-2xl p-6 shadow-xl flex flex-col gap-5"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#F4F6F7] border border-[#E2E6EA] flex items-center justify-center text-[#1E2D2A]">
                  <UserIcon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#171A1D]">
                    {user ? 'Account Settings' : 'Account Access'}
                  </h2>
                  <p className="text-xs text-[#5A626A]">
                    {user
                      ? 'Manage your profile and synced business cards'
                      : 'Sign in or create an account to save cards across devices'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close account modal"
                className="p-2 rounded-lg text-[#5A626A] hover:text-[#171A1D] hover:bg-[#F4F6F7] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {!user ? (
              <div className="flex flex-col gap-4">
                {/* One-click Google Sign-In */}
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

                <div className="flex items-center gap-3 text-[11px] text-[#6B747D]">
                  <div className="h-px flex-1 bg-[#E6E9ED]" />
                  <span>or with email</span>
                  <div className="h-px flex-1 bg-[#E6E9ED]" />
                </div>

                {/* Sign In / Create Account Switcher */}
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('signin');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      authTab === 'signin'
                        ? 'bg-white text-[#171A1D] shadow-xs'
                        : 'text-[#5A626A]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('signup');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      authTab === 'signup'
                        ? 'bg-white text-[#171A1D] shadow-xs'
                        : 'text-[#5A626A]'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                <form onSubmit={handleEmailSubmit} className="flex flex-col gap-3">
                  {authTab === 'signup' && (
                    <>
                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] font-medium text-[#4D555E]">
                          Full Name
                        </span>
                        <input
                          type="text"
                          required
                          maxLength={80}
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="Hermann Owono"
                          className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                        />
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] font-medium text-[#4D555E]">
                          Company or Business Name (Optional)
                        </span>
                        <input
                          type="text"
                          maxLength={80}
                          value={businessName}
                          onChange={(e) => setBusinessName(e.target.value)}
                          placeholder="Korsa Systems"
                          className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                        />
                      </label>
                    </>
                  )}

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-[#4D555E]">
                      Email Address
                    </span>
                    <input
                      type="email"
                      required
                      maxLength={120}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-[#4D555E]">
                      Password
                    </span>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                    />
                  </label>

                  {errorMsg && (
                    <p className="text-xs text-[#B91C1C] leading-relaxed">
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
                    disabled={isBusy}
                    className="mt-1 w-full px-4 py-2.5 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {isBusy
                      ? 'Please wait...'
                      : authTab === 'signup'
                        ? 'Create Account'
                        : 'Sign In'}
                  </button>

                  {authTab === 'signin' && (
                    <button
                      type="button"
                      onClick={handleResetPassword}
                      className="self-center text-xs text-[#5A626A] hover:text-[#171A1D] transition-colors cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </form>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="p-3.5 rounded-xl bg-[#F6F7F8] border border-[#E6E9ED] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#171A1D] truncate">
                      {user.email}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-[#5A626A]">
                      {user.emailVerified ? (
                        <span className="inline-flex items-center gap-1 text-[#1E2D2A] font-medium">
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Verified · Cloud Sync Active</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#B45309] font-medium">
                          <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Verification Pending</span>
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {savedCardsCount} {savedCardsCount === 1 ? 'Card' : 'Cards'}
                      </span>
                    </div>
                  </div>
                </div>

                {!user.emailVerified && (
                  <div className="p-3 rounded-xl bg-[#FEFCE8] border border-[#FDE68A] flex flex-col gap-2">
                    <p className="text-xs text-[#854D0E] leading-relaxed">
                      Verify your email address via the link sent to your inbox to sync your created and redesigned cards to Firestore.
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={handleResendVerification}
                        className="px-3 py-1.5 rounded-lg bg-white border border-[#E5D38A] text-xs font-medium text-[#713F12] cursor-pointer"
                      >
                        Resend Email
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={handleRefreshVerification}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        <span>Refresh Status</span>
                      </button>
                    </div>
                  </div>
                )}

                <form onSubmit={handleProfileSave} className="flex flex-col gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-[#4D555E]">
                      Display Name
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-[#4D555E]">
                      Business / Company Name
                    </span>
                    <input
                      type="text"
                      maxLength={80}
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                    />
                  </label>

                  {/* Email Notifications Toggle Switch */}
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E6E9ED] bg-[#FAFBFD] px-3.5 py-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {emailNotificationsEnabled ? (
                        <Bell
                          className="w-4 h-4 text-[#1E2D2A] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <BellOff
                          className="w-4 h-4 text-[#6B747D] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#171A1D]">
                          Email Notifications
                        </div>
                        <div className="text-[11px] text-[#5A626A] leading-snug">
                          Notify on sign-in, sign-up, and card export or print
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={emailNotificationsEnabled}
                      aria-label="Toggle email notifications"
                      disabled={isBusy}
                      onClick={handleToggleEmailNotifications}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                        emailNotificationsEnabled
                          ? 'bg-[#1E2D2A] border-[#1E2D2A]'
                          : 'bg-[#DCE0E5] border-[#CFD5DC]'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                          emailNotificationsEnabled
                            ? 'translate-x-6'
                            : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {errorMsg && (
                    <p className="text-xs text-[#B91C1C]">{errorMsg}</p>
                  )}
                  {infoMsg && (
                    <p className="inline-flex items-center gap-1.5 text-xs text-[#1E2D2A] font-medium">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{infoMsg}</span>
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#ECEFF2]">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleSignOut}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DCE0E5] text-xs font-medium text-[#5A626A] hover:text-[#171A1D] hover:bg-[#F6F7F8] transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>

                    <button
                      type="submit"
                      disabled={isBusy}
                      className="px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {isBusy ? 'Saving...' : 'Save Profile'}
                    </button>
                  </div>
                </form>

                {/* Permanent Account Deletion Zone */}
                <div className="pt-3 border-t border-[#ECEFF2] flex flex-col gap-3">
                  {!showDeleteConfirm ? (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] text-[#5A626A]">
                        Permanently remove your account and all saved cards
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setShowDeleteConfirm(true);
                          setErrorMsg(null);
                          setInfoMsg(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#FCA5A5] text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete Account</span>
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 flex flex-col gap-3">
                      <div className="flex items-start gap-2">
                        <AlertTriangle
                          className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div className="text-xs text-[#991B1B] leading-relaxed">
                          <strong className="font-semibold">Permanent action:</strong>{' '}
                          Your profile, all {savedCardsCount} saved{' '}
                          {savedCardsCount === 1 ? 'card' : 'cards'}, and local session cache will be permanently erased.
                        </div>
                      </div>

                      {hasPasswordProvider && (
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium text-[#7F1D1D]">
                            Current Password
                          </span>
                          <input
                            type="password"
                            autoComplete="current-password"
                            value={deletePassword}
                            onChange={(e) => setDeletePassword(e.target.value)}
                            placeholder="Enter your password"
                            className="rounded-lg border border-[#FCA5A5] bg-white px-3 py-1.5 text-xs text-[#171A1D] focus:border-[#B91C1C] focus:outline-none"
                          />
                        </label>
                      )}

                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] font-medium text-[#7F1D1D]">
                          Type DELETE to confirm
                        </span>
                        <input
                          type="text"
                          autoComplete="off"
                          value={deletePhrase}
                          onChange={(e) => setDeletePhrase(e.target.value)}
                          placeholder="DELETE"
                          className="rounded-lg border border-[#FCA5A5] bg-white px-3 py-1.5 text-xs font-mono text-[#171A1D] focus:border-[#B91C1C] focus:outline-none"
                        />
                      </label>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setShowDeleteConfirm(false);
                            setDeletePassword('');
                            setDeletePhrase('');
                            setErrorMsg(null);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs font-medium text-[#374151] hover:bg-[#F9FAFB] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={handleDeleteAccount}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#B91C1C] text-xs font-medium text-white hover:bg-[#991B1B] disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isBusy ? 'Deleting...' : 'Confirm Delete'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
