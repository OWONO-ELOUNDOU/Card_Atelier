import React, {useEffect, useMemo, useState} from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {useLanguage} from '../i18n/LanguageContext';
import {
  checkPublicSlugAvailable,
  sanitizePublicSlug,
} from '../services/firebaseService';
import type {CardDesignConfig} from '../types/card';
import {buildPublicCardPath} from '../utils/routing';
import {NfcWaveIcon} from './NfcIcons';

interface ShareCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: CardDesignConfig;
  shareId?: string;
  isEmailVerified: boolean;
  isPublishing: boolean;
  onPublish: (desiredSlug?: string) => Promise<{
    shareId?: string;
    error?: 'SLUG_TAKEN' | 'SLUG_INVALID' | 'UNKNOWN';
  }>;
  onUnpublish: () => Promise<void>;
  onUseShareUrlForQrAndNfc: (publicUrl: string) => void;
  onCopied: () => void;
}

type SlugStatus = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

/**
 * Modal for publishing, renaming the custom vanity slug, copying, and revoking
 * a card's opt-in public digital business card webpage (`/c/:shareId`).
 */
export const ShareCardModal: React.FC<ShareCardModalProps> = ({
  isOpen,
  onClose,
  config,
  shareId,
  isEmailVerified,
  isPublishing,
  onPublish,
  onUnpublish,
  onUseShareUrlForQrAndNfc,
  onCopied,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const {t} = useLanguage();
  const [copied, setCopied] = useState(false);
  const [slugDraft, setSlugDraft] = useState('');
  const [slugStatus, setSlugStatus] = useState<SlugStatus>('idle');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const sanitizedDraft = useMemo(
    () => sanitizePublicSlug(slugDraft),
    [slugDraft],
  );

  const publicUrl =
    shareId && typeof window !== 'undefined'
      ? `${window.location.origin}${buildPublicCardPath(shareId)}`
      : '';

  const previewSlugPath = buildPublicCardPath(
    sanitizedDraft || shareId || 'your-name',
  );

  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);
    setSubmitError(null);
    setSlugDraft(
      shareId ?? sanitizePublicSlug(config.data.fullName || config.title || ''),
    );
    setSlugStatus('idle');
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPublishing) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isPublishing, shareId, config.data.fullName, config.title, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = slugDraft.trim();
    if (!trimmed) {
      setSlugStatus('idle');
      return;
    }
    if (sanitizedDraft.length < 3 || sanitizedDraft.length > 80) {
      setSlugStatus('invalid');
      return;
    }
    if (shareId && sanitizedDraft === sanitizePublicSlug(shareId)) {
      setSlugStatus('available');
      return;
    }

    let cancelled = false;
    setSlugStatus('checking');
    const timer = window.setTimeout(async () => {
      const ok = await checkPublicSlugAvailable(sanitizedDraft, shareId);
      if (cancelled) return;
      setSlugStatus(ok ? 'available' : 'taken');
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, slugDraft, sanitizedDraft, shareId]);

  const handleCopy = async () => {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      onCopied();
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Allow manual selection if clipboard API is unavailable
    }
  };

  const handlePublishClick = async () => {
    setSubmitError(null);
    if (slugStatus === 'invalid') {
      setSubmitError(t.shareSlugInvalid);
      return;
    }
    if (slugStatus === 'taken') {
      setSubmitError(t.shareSlugTaken);
      return;
    }
    const desired = sanitizedDraft || undefined;
    const result = await onPublish(desired);
    if (result.error === 'SLUG_TAKEN') {
      setSlugStatus('taken');
      setSubmitError(t.shareSlugTaken);
    } else if (result.error === 'SLUG_INVALID') {
      setSlugStatus('invalid');
      setSubmitError(t.shareSlugInvalid);
    } else if (result.error === 'UNKNOWN') {
      setSubmitError(t.shareErrorToast);
    } else if (result.shareId) {
      setSlugDraft(result.shareId);
      setSlugStatus('available');
    }
  };

  const slugChanged = Boolean(
    shareId &&
      sanitizedDraft &&
      sanitizedDraft !== sanitizePublicSlug(shareId),
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="share-modal-backdrop"
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: prefersReducedMotion ? 0 : 0.16}}
          className="fixed inset-0 z-50 bg-[#171A1D]/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!isPublishing) onClose();
          }}
        >
          <motion.div
            key="share-modal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-modal-title"
            initial={prefersReducedMotion ? {opacity: 1} : {opacity: 0, scale: 0.96, y: 8}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, scale: 0.96, y: 8}}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.18,
              ease: [0.16, 1, 0.3, 1],
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white border border-[#E2E6EA] rounded-2xl p-6 shadow-xl flex flex-col gap-5"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F4F6F7] border border-[#E2E6EA] flex items-center justify-center text-[#1E2D2A] shrink-0">
                  <Link2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="share-modal-title"
                    className="font-display text-base font-semibold text-[#171A1D]"
                  >
                    {t.shareModalTitle}
                  </h2>
                  <p className="text-xs text-[#5A626A] mt-0.5">
                    {config.data.fullName || config.title} ·{' '}
                    <span className={shareId ? 'text-[#1E2D2A] font-medium' : ''}>
                      {shareId ? t.shareStatusLive : t.shareStatusPrivate}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isPublishing}
                onClick={onClose}
                aria-label={t.closeLabel}
                className="p-2 rounded-lg text-[#5A626A] hover:text-[#171A1D] hover:bg-[#F4F6F7] disabled:opacity-50 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs text-[#4D555E] leading-relaxed">
              {t.shareModalDesc}
            </p>

            {!isEmailVerified && (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FEFCE8] px-3.5 py-2.5 text-xs text-[#854D0E]">
                {t.shareRequiresVerification}
              </div>
            )}

            {/* Editable Custom Vanity Slug Input */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="share-custom-slug"
                  className="text-[11px] font-medium text-[#4D555E]"
                >
                  {t.shareSlugEditLabel}
                </label>
                <span className="text-[11px] font-medium">
                  {slugStatus === 'checking' && (
                    <span className="text-[#5A626A]">{t.shareSlugChecking}</span>
                  )}
                  {slugStatus === 'available' && (
                    <span className="text-[#1E2D2A]">{t.shareSlugAvailable}</span>
                  )}
                  {slugStatus === 'taken' && (
                    <span className="text-[#B91C1C]">{t.shareSlugTaken}</span>
                  )}
                  {slugStatus === 'invalid' && (
                    <span className="text-[#B91C1C]">{t.shareSlugInvalid}</span>
                  )}
                </span>
              </div>

              <div className="flex items-center rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] focus-within:border-[#1E2D2A] focus-within:bg-white overflow-hidden">
                <span className="px-2.5 py-2 text-[11px] font-mono text-[#5A626A] border-r border-[#E2E6EA] shrink-0">
                  /c/
                </span>
                <input
                  id="share-custom-slug"
                  type="text"
                  maxLength={80}
                  disabled={!isEmailVerified || isPublishing}
                  value={slugDraft}
                  onChange={(e) => {
                    setSlugDraft(e.target.value);
                    setSubmitError(null);
                  }}
                  placeholder={t.shareSlugPlaceholder}
                  className="flex-1 min-w-0 bg-transparent px-2.5 py-2 font-mono text-xs text-[#171A1D] focus:outline-none disabled:opacity-60"
                />
              </div>

              <span className="text-[10px] font-mono text-[#6B747D] truncate">
                {previewSlugPath}
              </span>
            </div>

            {submitError && (
              <p
                role="alert"
                className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
              >
                {submitError}
              </p>
            )}

            {/* Live Public Link Display */}
            {publicUrl && (
              <div className="rounded-xl border border-[#DCE0E5] bg-[#FAFBFD] p-3.5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#5A626A]">
                    {t.shareSlugLabel}
                  </span>
                  <a
                    href={publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E2D2A] hover:underline"
                  >
                    <span>{t.shareOpenPage}</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={publicUrl}
                    onFocus={(e) => e.target.select()}
                    aria-label={t.shareSlugLabel}
                    className="flex-1 min-w-0 rounded-lg border border-[#DCE0E5] bg-white px-3 py-2 font-mono text-[11px] text-[#171A1D] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.shareCopied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t.shareCopyLink}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#ECEFF2]">
                  <span className="text-[11px] text-[#5A626A]">
                    {t.shareIncludeQrHint}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUseShareUrlForQrAndNfc(publicUrl)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#1E2D2A] bg-white text-[11px] font-semibold text-[#1E2D2A] hover:bg-[#F4F7F6] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <NfcWaveIcon color="#1E2D2A" size={13} />
                    <span>{t.shareUseForNfc}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Privacy reassurance */}
            <div className="flex items-start gap-2 text-[11px] text-[#5A626A] leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-[#1E2D2A] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{t.sharePrivacyNote}</span>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#ECEFF2]">
              {shareId ? (
                <button
                  type="button"
                  disabled={isPublishing || !isEmailVerified}
                  onClick={() => void onUnpublish()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#FCA5A5] bg-white text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.shareUnpublishBtn}</span>
                </button>
              ) : (
                <span />
              )}

              <button
                type="button"
                disabled={
                  isPublishing ||
                  !isEmailVerified ||
                  slugStatus === 'checking' ||
                  slugStatus === 'taken' ||
                  slugStatus === 'invalid'
                }
                onClick={() => void handlePublishClick()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isPublishing
                    ? t.sharePublishing
                    : shareId
                      ? slugChanged
                        ? t.shareUpdateBtn
                        : t.shareUpdateBtn
                      : t.sharePublishBtn}
                </span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
