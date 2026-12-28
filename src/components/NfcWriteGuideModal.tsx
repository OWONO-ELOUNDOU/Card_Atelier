import React, {useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Smartphone,
  X,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {DEFAULT_NFC_CONFIG} from '../data/palettes';
import {useLanguage} from '../i18n/LanguageContext';
import type {CardDesignConfig} from '../types/card';
import {sanitizeFilename, sanitizeWebsiteUrl} from '../utils/sanitization';
import {buildVCardPayload, downloadTextFile} from '../utils/vcard';
import {NfcWaveIcon, ShortcutKindIcon} from './NfcIcons';

interface NfcWriteGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: CardDesignConfig;
}

type RecordMode = 'portfolio' | 'vcard';
type DevicePlatform = 'ios' | 'android' | 'webnfc';

interface WebNdefRecordInit {
  recordType: string;
  mediaType?: string;
  data: string | BufferSource;
}

interface WebNdefReader {
  write: (message: {records: WebNdefRecordInit[]}) => Promise<void>;
}

type WebNdefReaderConstructor = new () => WebNdefReader;

/**
 * Dedicated modal providing interactive payload selection, byte-size chip sizing,
 * live Web NFC writing when supported, and step-by-step instructions for writing
 * vCard and digital portfolio links onto physical NFC tags and stickers.
 */
export const NfcWriteGuideModal: React.FC<NfcWriteGuideModalProps> = ({
  isOpen,
  onClose,
  config,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const {t} = useLanguage();
  const activeNfc = config.nfcConfig ?? DEFAULT_NFC_CONFIG;
  const shortcuts = useMemo(
    () =>
      (config.linkShortcuts ?? [])
        .map((s) => ({...s, safeUrl: sanitizeWebsiteUrl(s.url)}))
        .filter((s) => Boolean(s.safeUrl)),
    [config.linkShortcuts],
  );

  const linkTargets = useMemo(() => {
    const items: {id: string; label: string; url: string}[] = [];
    const primaryWebsite = sanitizeWebsiteUrl(config.data.website);
    if (primaryWebsite) {
      items.push({
        id: 'primary-website',
        label: t.nfcPrimaryWebsiteLabel,
        url: primaryWebsite,
      });
    }
    for (const s of shortcuts) {
      items.push({
        id: s.id,
        label: s.label || 'Digital Shortcut',
        url: s.safeUrl,
      });
    }
    return items;
  }, [config.data.website, shortcuts, t.nfcPrimaryWebsiteLabel]);

  const [recordMode, setRecordMode] = useState<RecordMode>(() =>
    activeNfc.tapAction === 'vcard' ? 'vcard' : 'portfolio',
  );
  const [selectedLinkId, setSelectedLinkId] = useState<string>(() => {
    if (
      activeNfc.tapAction === 'shortcut' &&
      activeNfc.primaryShortcutId &&
      linkTargets.some((t) => t.id === activeNfc.primaryShortcutId)
    ) {
      return activeNfc.primaryShortcutId;
    }
    return linkTargets[0]?.id ?? '';
  });
  const [platform, setPlatform] = useState<DevicePlatform>('ios');
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [writeStatus, setWriteStatus] = useState<{
    type: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);
  const [isWritingNfc, setIsWritingNfc] = useState(false);

  const vcardPayload = useMemo(
    () => buildVCardPayload(config.data, config.linkShortcuts ?? []),
    [config.data, config.linkShortcuts],
  );

  const activeLinkTarget =
    linkTargets.find((t) => t.id === selectedLinkId) ?? linkTargets[0] ?? null;

  const activePayload =
    recordMode === 'vcard'
      ? vcardPayload
      : activeLinkTarget?.url ?? 'https://';

  const payloadBytes = useMemo(
    () => new TextEncoder().encode(activePayload).length,
    [activePayload],
  );

  const recommendedChip =
    payloadBytes <= 130
      ? 'NTAG213 (144 bytes) or larger'
      : payloadBytes <= 480
        ? 'NTAG215 (504 bytes) or NTAG216'
        : 'NTAG216 (888 bytes)';

  const webNfcSupported =
    typeof window !== 'undefined' && 'NDEFReader' in window;

  useEffect(() => {
    if (!isOpen) return;
    setCopiedPayload(false);
    setWriteStatus(null);
    setRecordMode(activeNfc.tapAction === 'vcard' ? 'vcard' : 'portfolio');
    if (
      activeNfc.tapAction === 'shortcut' &&
      activeNfc.primaryShortcutId &&
      linkTargets.some((t) => t.id === activeNfc.primaryShortcutId)
    ) {
      setSelectedLinkId(activeNfc.primaryShortcutId);
    } else if (linkTargets[0]?.id) {
      setSelectedLinkId(linkTargets[0].id);
    }
  }, [isOpen, activeNfc.tapAction, activeNfc.primaryShortcutId, linkTargets]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isWritingNfc) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isWritingNfc, onClose]);

  const handleCopyPayload = async () => {
    try {
      await navigator.clipboard.writeText(activePayload);
      setCopiedPayload(true);
      window.setTimeout(() => setCopiedPayload(false), 1800);
    } catch {
      setWriteStatus({
        type: 'error',
        text: t.nfcClipboardError,
      });
    }
  };

  const handleDownloadVCard = () => {
    const slug = sanitizeFilename(config.data.fullName || config.title);
    downloadTextFile(vcardPayload, `${slug}.vcf`, 'text/vcard;charset=utf-8');
  };

  const handleWebNfcWrite = async () => {
    const ReaderCtor = (
      window as unknown as {NDEFReader?: WebNdefReaderConstructor}
    ).NDEFReader;
    if (!ReaderCtor) {
      setWriteStatus({
        type: 'error',
        text: t.nfcWriteOnlyChrome,
      });
      return;
    }

    if (recordMode === 'portfolio' && !activeLinkTarget?.url) {
      setWriteStatus({
        type: 'error',
        text: t.nfcWriteMissingUrl,
      });
      return;
    }

    setIsWritingNfc(true);
    setWriteStatus({
      type: 'info',
      text: t.nfcWriteHoldPrompt,
    });

    try {
      const ndef = new ReaderCtor();
      if (recordMode === 'portfolio' && activeLinkTarget) {
        await ndef.write({
          records: [{recordType: 'url', data: activeLinkTarget.url}],
        });
      } else {
        const encoder = new TextEncoder();
        await ndef.write({
          records: [
            {
              recordType: 'mime',
              mediaType: 'text/vcard',
              data: encoder.encode(vcardPayload),
            },
          ],
        });
      }
      setWriteStatus({
        type: 'success',
        text: t.nfcWriteSuccess,
      });
    } catch (err) {
      setWriteStatus({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to write to NFC tag. Ensure NFC is turned on and the tag is unlocked.',
      });
    } finally {
      setIsWritingNfc(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="nfc-guide-backdrop"
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: prefersReducedMotion ? 0 : 0.16}}
          className="fixed inset-0 z-50 bg-[#171A1D]/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!isWritingNfc) onClose();
          }}
        >
          <motion.div
            key="nfc-guide-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={t.nfcModalAria}
            initial={
              prefersReducedMotion
                ? {opacity: 1}
                : {opacity: 0, scale: 0.97, y: 8}
            }
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={
              prefersReducedMotion
                ? {opacity: 0}
                : {opacity: 0, scale: 0.97, y: 8}
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 0.18,
              ease: [0.16, 1, 0.3, 1],
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-[#E2E6EA] rounded-2xl p-6 shadow-xl flex flex-col gap-6"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F4F6F7] border border-[#E2E6EA] flex items-center justify-center text-[#1E2D2A] shrink-0">
                  <NfcWaveIcon color="#1E2D2A" size={20} />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-[#171A1D] [text-wrap:balance]">
                    {t.nfcModalTitle}
                  </h2>
                  <p className="text-xs text-[#5A626A] mt-0.5">
                    {config.data.fullName || config.title} ·{' '}
                    <span className="font-mono tabular-nums">
                      {t.nfcChipRecommended(payloadBytes, recommendedChip)}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isWritingNfc}
                onClick={onClose}
                aria-label={t.closeLabel}
                className="p-2 rounded-lg text-[#5A626A] hover:text-[#171A1D] hover:bg-[#F4F6F7] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Record Type & Live Generated Payload */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#171A1D]">
                  {t.nfcStep1Title}
                </span>

                <div
                  role="tablist"
                  aria-label={t.nfcStep1Title}
                  className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={recordMode === 'portfolio'}
                    onClick={() => {
                      setRecordMode('portfolio');
                      setWriteStatus(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      recordMode === 'portfolio'
                        ? 'bg-white text-[#171A1D] shadow-xs'
                        : 'text-[#5A626A] hover:text-[#171A1D]'
                    }`}
                  >
                    {t.nfcModePortfolio}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={recordMode === 'vcard'}
                    onClick={() => {
                      setRecordMode('vcard');
                      setWriteStatus(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      recordMode === 'vcard'
                        ? 'bg-white text-[#171A1D] shadow-xs'
                        : 'text-[#5A626A] hover:text-[#171A1D]'
                    }`}
                  >
                    {t.nfcModeVCard}
                  </button>
                </div>
              </div>

              {recordMode === 'portfolio' && (
                <div className="flex flex-wrap gap-1.5">
                  {linkTargets.length > 0 ? (
                    linkTargets.map((target) => {
                      const active = activeLinkTarget?.id === target.id;
                      const shortcutItem = shortcuts.find(
                        (s) => s.id === target.id,
                      );
                      return (
                        <button
                          key={target.id}
                          type="button"
                          onClick={() => setSelectedLinkId(target.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'border-[#1E2D2A] bg-[#F4F7F6] text-[#171A1D]'
                              : 'border-[#DCE0E5] bg-white text-[#5A626A] hover:text-[#171A1D]'
                          }`}
                        >
                          {shortcutItem ? (
                            <ShortcutKindIcon
                              kind={shortcutItem.kind}
                              className="w-3.5 h-3.5 text-[#1E2D2A]"
                            />
                          ) : (
                            <ExternalLink
                              className="w-3.5 h-3.5 text-[#1E2D2A]"
                              aria-hidden="true"
                            />
                          )}
                          <span>{target.label}</span>
                        </button>
                      );
                    })
                  ) : (
                    <p className="text-xs text-[#991B1B]">
                      {t.nfcNoLinkHint}
                    </p>
                  )}
                </div>
              )}

              <div className="rounded-xl border border-[#DCE0E5] bg-[#FAFBFD] p-3.5 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#5A626A]">
                    {recordMode === 'portfolio'
                      ? t.nfcRecordTypeUrl
                      : t.nfcRecordTypeVCard}
                  </span>
                  <div className="flex items-center gap-2">
                    {recordMode === 'vcard' && (
                      <button
                        type="button"
                        onClick={handleDownloadVCard}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCE0E5] bg-white text-[11px] font-medium text-[#171A1D] hover:bg-[#F4F6F7] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3 h-3" aria-hidden="true" />
                        <span>{t.nfcDownloadVcf}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyPayload()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E2D2A] text-[11px] font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copiedPayload ? (
                        <>
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>{t.shareCopied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          <span>{t.custCopyPayload}</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <pre className="max-h-28 overflow-auto rounded-lg border border-[#E6E9ED] bg-white p-2.5 font-mono text-[11px] text-[#171A1D] leading-relaxed whitespace-pre-wrap break-all">
                  {activePayload}
                </pre>
              </div>
            </div>

            <div className="h-px bg-[#ECEFF2]" />

            {/* Device-by-Device Programming Walkthrough */}
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#171A1D]">
                  {t.nfcStep2Title}
                </span>

                <div
                  role="tablist"
                  aria-label={t.nfcStep2Title}
                  className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]"
                >
                  {(
                    [
                      {id: 'ios', label: t.nfcPlatformIos},
                      {id: 'android', label: t.nfcPlatformAndroid},
                      {id: 'webnfc', label: t.nfcPlatformWebNfc},
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={platform === item.id}
                      onClick={() => {
                        setPlatform(item.id);
                        setWriteStatus(null);
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        platform === item.id
                          ? 'bg-white text-[#171A1D] shadow-xs'
                          : 'text-[#5A626A] hover:text-[#171A1D]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {platform === 'ios' && (
                <ol className="flex flex-col gap-3 text-xs text-[#3D444B] leading-relaxed">
                  {[t.nfcIos1, t.nfcIos2, t.nfcIos3].map((step, idx) => (
                    <li key={idx} className="flex gap-3">
                      <span className="font-mono font-semibold text-[#1E2D2A] tabular-nums shrink-0">
                        0{idx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              )}

              {platform === 'android' && (
                <ol className="flex flex-col gap-3 text-xs text-[#3D444B] leading-relaxed">
                  {[t.nfcAndroid1, t.nfcAndroid2, t.nfcAndroid3].map((step, idx) => (
                    <li key={idx} className="flex gap-3">
                      <span className="font-mono font-semibold text-[#1E2D2A] tabular-nums shrink-0">
                        0{idx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              )}

              {platform === 'webnfc' && (
                <div className="flex flex-col gap-3">
                  <p className="text-xs text-[#3D444B] leading-relaxed">
                    {t.nfcWebNfcIntro(recordMode === 'portfolio' ? 'URL' : 'vCard')}
                  </p>

                  {writeStatus && (
                    <div
                      role={writeStatus.type === 'error' ? 'alert' : 'status'}
                      className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
                        writeStatus.type === 'error'
                          ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
                          : writeStatus.type === 'success'
                            ? 'border-[#C6D8D1] bg-[#EEF4F1] text-[#1E2D2A]'
                            : 'border-[#DCE0E5] bg-[#FAFBFD] text-[#171A1D]'
                      }`}
                    >
                      {writeStatus.type === 'error' ? (
                        <AlertTriangle
                          className="w-4 h-4 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <Check
                          className="w-4 h-4 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                      )}
                      <span>{writeStatus.text}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE0E5] bg-[#FAFBFD] p-3.5">
                    <div className="flex items-center gap-2.5">
                      <Smartphone
                        className="w-4 h-4 text-[#1E2D2A] shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-xs text-[#3D444B]">
                        {webNfcSupported
                          ? t.nfcWebNfcDetected
                          : t.nfcWebNfcUnsupported}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={isWritingNfc || !webNfcSupported}
                      onClick={() => void handleWebNfcWrite()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <NfcWaveIcon color="#FFFFFF" size={14} />
                      <span>
                        {isWritingNfc
                          ? t.nfcWritingNow
                          : t.nfcWriteDirectBtn}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="h-px bg-[#ECEFF2]" />

            {/* Sticker & Card Hardware Best Practices */}
            <div className="flex flex-col gap-2.5 text-xs text-[#5A626A] leading-relaxed">
              <span className="font-semibold text-[#171A1D]">
                {t.nfcStep3Title}
              </span>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 list-disc list-inside">
                <li>{t.nfcTip1}</li>
                <li>{t.nfcTip2}</li>
                <li>{t.nfcTip3}</li>
                <li>{t.nfcTip4}</li>
              </ul>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
