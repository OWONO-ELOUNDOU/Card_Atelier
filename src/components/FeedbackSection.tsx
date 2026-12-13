import React, {useCallback, useEffect, useRef, useState} from 'react';
import type {User} from 'firebase/auth';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Mail,
  MessageSquare,
  Send,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {
  deleteUserFeedback,
  fetchUserFeedback,
  submitUserFeedback,
} from '../services/firebaseService';
import type {UserFeedbackRecord, UserProfileData} from '../types/card';
import {sanitizeText} from '../utils/sanitization';

interface FeedbackSectionProps {
  user: User;
  profile: UserProfileData | null;
  defaultCompanyName?: string;
  onOpenAccount?: () => void;
}

const SUBMIT_COOLDOWN_MS = 5000;

/**
 * Translates structured Firestore JSON errors or validation errors into concise,
 * human-readable feedback messages without exposing raw technical payloads.
 */
function formatFeedbackError(err: unknown): string {
  const rawMessage =
    err instanceof Error ? err.message : 'Unable to complete your request.';
  try {
    const parsed = JSON.parse(rawMessage) as {error?: string};
    if (typeof parsed.error === 'string' && parsed.error.trim()) {
      const lower = parsed.error.toLowerCase();
      if (lower.includes('offline') || lower.includes('unavailable')) {
        return 'Unable to reach cloud storage right now. Please check your connection and try again.';
      }
      if (lower.includes('missing or insufficient permissions')) {
        return 'Your account must be email-verified before submitting feedback.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error string
  }
  return rawMessage;
}

function formatFeedbackTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Comment & feedback section persisted to Cloud Firestore with full name,
 * email, company/business name, and message, plus toast and inline notifications.
 */
export const FeedbackSection: React.FC<FeedbackSectionProps> = ({
  user,
  profile,
  defaultCompanyName = '',
  onOpenAccount,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const initialFullName = profile?.displayName || user.displayName || '';
  const initialEmail = profile?.email || user.email || '';
  const initialCompany = profile?.businessName || defaultCompanyName || '';

  const [fullName, setFullName] = useState(initialFullName);
  const [email, setEmail] = useState(initialEmail);
  const [companyName, setCompanyName] = useState(initialCompany);
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const dirtyFieldsRef = useRef({
    fullName: false,
    email: false,
    companyName: false,
  });

  const [comments, setComments] = useState<UserFeedbackRecord[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [lastSubmittedAt, setLastSubmittedAt] = useState(0);

  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Synchronize untouched fields when async profile metadata arrives
  useEffect(() => {
    if (!dirtyFieldsRef.current.fullName && (profile?.displayName || user.displayName)) {
      setFullName(profile?.displayName || user.displayName || '');
    }
    if (!dirtyFieldsRef.current.email && (profile?.email || user.email)) {
      setEmail(profile?.email || user.email || '');
    }
    if (!dirtyFieldsRef.current.companyName && (profile?.businessName || defaultCompanyName)) {
      setCompanyName(profile?.businessName || defaultCompanyName || '');
    }
  }, [profile, user, defaultCompanyName]);

  // Auto-dismiss success notification after 6 seconds
  useEffect(() => {
    if (!notification || notification.type !== 'success') return;
    const timer = window.setTimeout(() => {
      setNotification(null);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [notification]);

  const loadFeedbackHistory = useCallback(async () => {
    setIsLoadingComments(true);
    setHistoryError(null);
    try {
      const items = await fetchUserFeedback(user.uid);
      setComments(items);
    } catch (err) {
      setHistoryError(formatFeedbackError(err));
    } finally {
      setIsLoadingComments(false);
    }
  }, [user.uid]);

  useEffect(() => {
    void loadFeedbackHistory();
  }, [loadFeedbackHistory]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotification(null);

    if (honeypot.trim().length > 0) {
      setNotification({
        type: 'error',
        text: 'Submission blocked by automated spam protection.',
      });
      return;
    }

    if (!user.emailVerified) {
      setNotification({
        type: 'error',
        text: 'Please verify your email address in Account settings before submitting feedback.',
      });
      return;
    }

    const elapsed = Date.now() - lastSubmittedAt;
    if (lastSubmittedAt > 0 && elapsed < SUBMIT_COOLDOWN_MS) {
      const waitSec = Math.ceil((SUBMIT_COOLDOWN_MS - elapsed) / 1000);
      setNotification({
        type: 'error',
        text: `Please wait ${waitSec}s before submitting another comment.`,
      });
      return;
    }

    const cleanName = sanitizeText(fullName.trim(), 80).trim();
    const cleanEmail = sanitizeText(email.trim(), 120).trim();
    const cleanCompany = sanitizeText(companyName.trim(), 80).trim();
    const cleanMessage = sanitizeText(message.trim(), 1000).trim();

    if (!cleanName) {
      setNotification({type: 'error', text: 'Please enter your full name.'});
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setNotification({
        type: 'error',
        text: 'Please enter a valid email address.',
      });
      return;
    }
    if (cleanMessage.length < 5) {
      setNotification({
        type: 'error',
        text: 'Please write a comment of at least 5 characters.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const saved = await submitUserFeedback(user.uid, {
        fullName: cleanName,
        email: cleanEmail,
        companyName: cleanCompany,
        message: cleanMessage,
      });
      setComments((prev) => [saved, ...prev]);
      setMessage('');
      setLastSubmittedAt(Date.now());
      setNotification({
        type: 'success',
        text: 'Feedback submitted and saved to your account.',
      });
    } catch (err) {
      setNotification({
        type: 'error',
        text: formatFeedbackError(err),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteComment = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteUserFeedback(id);
      setComments((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setNotification({
        type: 'error',
        text: formatFeedbackError(err),
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      id="feedback-section"
      aria-labelledby="feedback-heading"
      className="no-print max-w-[1340px] mx-auto px-6 pb-8"
    >
      {/* Floating Status Notification Toast */}
      <AnimatePresence>
        {notification && (
          <motion.div
            key={`feedback-toast-${notification.type}`}
            role={notification.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            initial={prefersReducedMotion ? false : {opacity: 0, y: 12}}
            animate={{opacity: 1, y: 0}}
            exit={prefersReducedMotion ? undefined : {opacity: 0, y: 8}}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.18,
              ease: [0.16, 1, 0.3, 1],
            }}
            className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 shadow-md flex items-start gap-2.5 text-xs ${
              notification.type === 'success'
                ? 'border-[#B8D4C9] bg-[#F2F7F4] text-[#1E2D2A]'
                : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            {notification.type === 'success' ? (
              <CheckCircle2
                className="w-4 h-4 shrink-0 mt-0.5 text-[#1E2D2A]"
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]"
                aria-hidden="true"
              />
            )}
            <span className="flex-1 leading-relaxed font-medium">
              {notification.text}
            </span>
            <button
              type="button"
              onClick={() => setNotification(null)}
              aria-label="Dismiss notification"
              className="p-0.5 rounded-md opacity-70 hover:opacity-100 transition-opacity cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bg-white border border-[#E2E6EA] rounded-2xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Feedback Form */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <MessageSquare
                  className="w-4 h-4 text-[#1E2D2A] shrink-0"
                  aria-hidden="true"
                />
                <h2
                  id="feedback-heading"
                  className="font-display text-lg font-semibold tracking-tight text-[#171A1D] [text-wrap:balance]"
                >
                  Feedback &amp; Comments
                </h2>
              </div>
              <p className="text-xs text-[#5A626A] leading-relaxed">
                Share product feedback, layout requests, or issues. Submissions are securely saved with your contact details.
              </p>
            </div>

            {!user.emailVerified && (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FEFCE8] px-3.5 py-2.5 text-xs text-[#854D0E] flex flex-wrap items-center justify-between gap-3">
                <span>
                  Verify your email address to submit feedback to the cloud database.
                </span>
                {onOpenAccount && (
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    className="font-semibold underline cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    Open Account
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
              {/* Automated bot honeypot field */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="feedback-website-trap">Leave blank</label>
                <input
                  id="feedback-website-trap"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-medium text-[#4D555E]">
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
                      value={fullName}
                      onChange={(e) => {
                        dirtyFieldsRef.current.fullName = true;
                        setFullName(sanitizeText(e.target.value, 80));
                      }}
                      placeholder="Hermann Owono"
                      className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] pl-9 pr-3 py-2 text-xs text-[#171A1D] placeholder:text-[#9AA2AB] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-medium text-[#4D555E]">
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
                      value={email}
                      onChange={(e) => {
                        dirtyFieldsRef.current.email = true;
                        setEmail(sanitizeText(e.target.value, 120));
                      }}
                      placeholder="name@company.com"
                      className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] pl-9 pr-3 py-2 text-xs text-[#171A1D] placeholder:text-[#9AA2AB] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                    />
                  </div>
                </label>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-[#4D555E]">
                  Company / Business Name
                </span>
                <div className="relative">
                  <Building2
                    className="w-3.5 h-3.5 text-[#6B747D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={companyName}
                    onChange={(e) => {
                      dirtyFieldsRef.current.companyName = true;
                      setCompanyName(sanitizeText(e.target.value, 80));
                    }}
                    placeholder="Studio or business name (optional)"
                    className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] pl-9 pr-3 py-2 text-xs text-[#171A1D] placeholder:text-[#9AA2AB] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#4D555E]">
                    Comment / Message
                  </span>
                  <span className="font-mono text-[10px] text-[#6B747D] tabular-nums">
                    {message.length}/1000
                  </span>
                </div>
                <textarea
                  rows={4}
                  required
                  maxLength={1000}
                  value={message}
                  onChange={(e) => setMessage(sanitizeText(e.target.value, 1000))}
                  placeholder="Write your feedback or comment..."
                  className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2.5 text-xs text-[#171A1D] placeholder:text-[#9AA2AB] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors resize-y min-h-[96px]"
                />
              </label>

              <AnimatePresence>
                {notification && (
                  <motion.div
                    key={`inline-notice-${notification.type}`}
                    role={notification.type === 'error' ? 'alert' : 'status'}
                    initial={prefersReducedMotion ? false : {opacity: 0, y: -4}}
                    animate={{opacity: 1, y: 0}}
                    exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
                    transition={{duration: prefersReducedMotion ? 0 : 0.14}}
                    className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center gap-2 ${
                      notification.type === 'success'
                        ? 'border-[#B8D4C9] bg-[#F2F7F4] text-[#1E2D2A]'
                        : 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                    }`}
                  >
                    {notification.type === 'success' ? (
                      <CheckCircle2
                        className="w-3.5 h-3.5 shrink-0 text-[#1E2D2A]"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertCircle
                        className="w-3.5 h-3.5 shrink-0 text-[#B91C1C]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="flex-1">{notification.text}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex items-center justify-end pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isSubmitting ? 'Submitting...' : 'Submit Feedback'}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Right Column: Submitted Comments History */}
          <div className="lg:col-span-5 border-t lg:border-t-0 lg:border-l border-[#ECEFF2] bg-[#FAFBFD] p-6 sm:p-8 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-[#171A1D]">
                Your Submitted Comments
              </h3>
              <span className="font-mono text-[11px] text-[#5A626A] tabular-nums">
                {comments.length} {comments.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {isLoadingComments ? (
              <div className="flex flex-col gap-3" aria-busy="true">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="py-3 border-t border-[#ECEFF2] animate-pulse flex flex-col gap-2"
                  >
                    <div className="h-3 w-36 rounded bg-[#E6E9ED]" />
                    <div className="h-3 w-full rounded bg-[#ECEFF2]" />
                    <div className="h-3 w-3/4 rounded bg-[#ECEFF2]" />
                  </div>
                ))}
              </div>
            ) : historyError ? (
              <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B] flex flex-col gap-2">
                <span>{historyError}</span>
                <button
                  type="button"
                  onClick={() => void loadFeedbackHistory()}
                  className="self-start font-semibold underline cursor-pointer whitespace-nowrap"
                >
                  Retry Loading
                </button>
              </div>
            ) : comments.length === 0 ? (
              <div className="py-8 text-xs text-[#5A626A] leading-relaxed border-t border-[#ECEFF2]">
                No comments submitted yet. Use the form to send your first piece of feedback.
              </div>
            ) : (
              <div className="max-h-[380px] overflow-y-auto pr-1 divide-y divide-[#ECEFF2]">
                <AnimatePresence initial={false}>
                  {comments.map((item) => (
                    <motion.article
                      key={item.id}
                      initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
                      animate={{opacity: 1, y: 0}}
                      exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
                      transition={{duration: prefersReducedMotion ? 0 : 0.16}}
                      className="py-3.5 first:pt-2 flex flex-col gap-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#171A1D] truncate">
                            {item.fullName}
                          </div>
                          <div className="text-[11px] text-[#5A626A] truncate">
                            {item.companyName ? `${item.companyName} · ` : ''}
                            {item.email}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-[10px] text-[#6B747D] tabular-nums whitespace-nowrap">
                            {formatFeedbackTimestamp(item.createdAt)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleDeleteComment(item.id)}
                            disabled={deletingId === item.id}
                            aria-label="Delete submitted comment"
                            className="p-1 rounded-md text-[#6B747D] hover:text-[#B91C1C] transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[#3D444B] leading-relaxed whitespace-pre-wrap break-words">
                        {item.message}
                      </p>
                    </motion.article>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
