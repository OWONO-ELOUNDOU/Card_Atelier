import React, {useEffect, useMemo, useState} from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  QrCode,
  RotateCw,
  X,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import QRCode from 'qrcode';
import {CARD_DIMENSIONS, CURATED_PALETTES} from '../data/palettes';
import {useLanguage} from '../i18n/LanguageContext';
import {fetchPublicCardByShareId} from '../services/firebaseService';
import type {CardDesignConfig, CardSide, ColorPalette} from '../types/card';
import {buildPublicCardPath} from '../utils/routing';
import {sanitizeFilename, sanitizeWebsiteUrl} from '../utils/sanitization';
import {buildVCardPayload, downloadTextFile} from '../utils/vcard';
import {BusinessCardBack} from './BusinessCardBack';
import {BusinessCardFront} from './BusinessCardFront';
import {ShortcutKindIcon} from './NfcIcons';
import {QrCodeMatrix} from './QrCodeMatrix';

interface PublicCardViewProps {
  shareId: string;
  onOpenAtelier: () => void;
}

function resolvePalette(card: CardDesignConfig): ColorPalette {
  if (card.useCustomPalette && card.customPalette) {
    return card.customPalette;
  }
  return (
    CURATED_PALETTES.find((p) => p.id === card.paletteId) ?? CURATED_PALETTES[0]
  );
}

/**
 * Mobile-first public digital business card page served at `/c/:shareId`.
 * Works without authentication so NFC taps and QR scans open instantly.
 */
export const PublicCardView: React.FC<PublicCardViewProps> = ({
  shareId,
  onOpenAtelier,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const {locale, toggleLocale, t} = useLanguage();
  const [card, setCard] = useState<CardDesignConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [side, setSide] = useState<CardSide>('front');
  const [copiedField, setCopiedField] = useState<'phone' | 'email' | null>(null);
  const [isQrOpen, setIsQrOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublicCardByShareId(shareId)
      .then((result) => {
        if (!active) return;
        setCard(result);
        if (result?.data.fullName) {
          document.title = `${result.data.fullName} · Card Atelier`;
        }
      })
      .catch(() => {
        if (!active) return;
        setCard(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [shareId]);

  useEffect(() => {
    if (!isQrOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsQrOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isQrOpen]);

  const palette = useMemo(() => (card ? resolvePalette(card) : CURATED_PALETTES[0]), [card]);
  const dimension = useMemo(
    () =>
      card
        ? CARD_DIMENSIONS.find((d) => d.id === card.dimensionId) ?? CARD_DIMENSIONS[0]
        : CARD_DIMENSIONS[0],
    [card],
  );

  const publicShareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}${buildPublicCardPath(shareId)}`;
  }, [shareId]);

  const safeWebsite = useMemo(
    () => (card ? sanitizeWebsiteUrl(card.data.website) : ''),
    [card],
  );

  const safeShortcuts = useMemo(
    () =>
      (card?.linkShortcuts ?? [])
        .map((s) => ({...s, safeUrl: sanitizeWebsiteUrl(s.url)}))
        .filter((s) => s.label.trim().length > 0 && Boolean(s.safeUrl)),
    [card],
  );

  const primaryPhone = useMemo(() => {
    if (!card?.data.phone) return '';
    return card.data.phone.split('/')[0]?.trim() ?? '';
  }, [card]);

  const safeTelHref = useMemo(() => {
    const cleaned = primaryPhone.replace(/[^+\d]/g, '');
    return cleaned.length >= 6 ? `tel:${cleaned}` : '';
  }, [primaryPhone]);

  const safeMailHref = useMemo(() => {
    const email = card?.data.email?.trim() ?? '';
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? `mailto:${email}` : '';
  }, [card]);

  const handleDownloadVCard = () => {
    if (!card) return;
    const payload = buildVCardPayload(card.data, card.linkShortcuts ?? []);
    const slug = sanitizeFilename(card.data.fullName || 'contact');
    downloadTextFile(payload, `${slug}.vcf`, 'text/vcard;charset=utf-8');
  };

  const handleDownloadQrPng = async () => {
    if (!publicShareUrl) return;
    try {
      const dataUrl = await QRCode.toDataURL(publicShareUrl, {
        width: 1024,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#171A1D',
          light: '#FFFFFF',
        },
      });
      const slug = sanitizeFilename(card?.data.fullName || shareId || 'digital-card');
      const anchor = document.createElement('a');
      anchor.href = dataUrl;
      anchor.download = `${slug}-qr.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch {
      // Ignore QR generation errors silently
    }
  };

  const handleCopy = async (field: 'phone' | 'email', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // Ignore clipboard permission denials quietly on restricted mobile webviews
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F8] text-[#171A1D] flex flex-col">
      <header className="w-full max-w-lg mx-auto px-5 pt-5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenAtelier}
          className="font-display text-sm font-semibold tracking-tight text-[#171A1D] hover:opacity-80 cursor-pointer"
        >
          Card Atelier
        </button>

        <button
          type="button"
          onClick={toggleLocale}
          aria-label={locale === 'en' ? 'Passer en français' : 'Switch to English'}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{locale === 'en' ? 'FR' : 'EN'}</span>
        </button>
      </header>

      <main className="flex-1 w-full max-w-lg mx-auto px-5 py-6 flex flex-col justify-center">
        {loading ? (
          <div className="bg-white border border-[#E2E6EA] rounded-2xl p-10 text-center text-xs text-[#5A626A]">
            {t.publicLoading}
          </div>
        ) : !card ? (
          <div className="bg-white border border-[#E2E6EA] rounded-2xl p-8 text-center flex flex-col items-center gap-4">
            <h1 className="font-display text-lg font-semibold text-[#171A1D]">
              {t.publicNotFoundTitle}
            </h1>
            <p className="text-xs text-[#5A626A] max-w-xs leading-relaxed">
              {t.publicNotFoundDesc}
            </p>
            <button
              type="button"
              onClick={onOpenAtelier}
              className="px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer"
            >
              {t.publicBackToAtelier}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {/* Interactive Flippable Card Preview */}
            <div className="flex flex-col items-center gap-3">
              <div
                role="button"
                tabIndex={0}
                onClick={() => setSide((prev) => (prev === 'front' ? 'back' : 'front'))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSide((prev) => (prev === 'front' ? 'back' : 'front'));
                  }
                }}
                aria-label={t.publicFlipCard}
                className={`w-full card-perspective cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E2D2A] rounded-xl ${
                  dimension.id === 'square-modern' ? 'max-w-[320px]' : ''
                }`}
              >
                <motion.div
                  className="relative w-full card-preserve-3d"
                  style={{
                    aspectRatio: `${dimension.widthMm} / ${dimension.heightMm}`,
                  }}
                  animate={{rotateY: side === 'back' ? 180 : 0}}
                  transition={
                    prefersReducedMotion
                      ? {duration: 0}
                      : {type: 'spring', stiffness: 220, damping: 24, mass: 0.9}
                  }
                >
                  <div className="absolute inset-0 card-backface-hidden rounded-xl overflow-hidden shadow-[0_18px_40px_-16px_rgba(18,24,28,0.22)] border border-black/8">
                    <BusinessCardFront
                      config={card}
                      palette={palette}
                      dimension={dimension}
                    />
                  </div>
                  <div className="absolute inset-0 card-backface-hidden card-rotate-y-180 rounded-xl overflow-hidden shadow-[0_18px_40px_-16px_rgba(18,24,28,0.22)] border border-black/8">
                    <BusinessCardBack
                      config={card}
                      palette={palette}
                      dimension={dimension}
                    />
                  </div>
                </motion.div>
              </div>

              <button
                type="button"
                onClick={() => setSide((prev) => (prev === 'front' ? 'back' : 'front'))}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A626A] hover:text-[#171A1D] cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {side === 'front' ? t.publicFront : t.publicBack} · {t.publicFlipCard}
                </span>
              </button>
            </div>

            {/* Primary Save Contact & QR Code Actions */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadVCard}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1E2D2A] text-sm font-semibold text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>{t.publicSaveContact}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsQrOpen(true)}
                aria-label={t.publicShowQr}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-3 rounded-xl border border-[#DCE0E5] bg-white text-xs font-semibold text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <QrCode className="w-4 h-4 text-[#1E2D2A]" aria-hidden="true" />
                <span>{t.publicShowQr}</span>
              </button>
            </div>

            {/* Quick Contact Actions */}
            <div className="bg-white border border-[#E2E6EA] rounded-2xl p-4 flex flex-col gap-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {safeTelHref && (
                  <a
                    href={safeTelHref}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#DCE0E5] bg-[#FAFBFD] text-xs font-medium text-[#171A1D] hover:bg-[#F1F3F5] transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#1E2D2A]" aria-hidden="true" />
                    <span>{t.publicCall}</span>
                  </a>
                )}
                {safeMailHref && (
                  <a
                    href={safeMailHref}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#DCE0E5] bg-[#FAFBFD] text-xs font-medium text-[#171A1D] hover:bg-[#F1F3F5] transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-[#1E2D2A]" aria-hidden="true" />
                    <span>{t.publicEmail}</span>
                  </a>
                )}
                {safeWebsite && (
                  <a
                    href={safeWebsite}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#DCE0E5] bg-[#FAFBFD] text-xs font-medium text-[#171A1D] hover:bg-[#F1F3F5] transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5 text-[#1E2D2A]" aria-hidden="true" />
                    <span>{t.publicVisitWebsite}</span>
                  </a>
                )}
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-[#ECEFF2] text-xs">
                {card.data.phone && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[#3D444B] min-w-0 truncate">
                      <Phone className="w-3.5 h-3.5 text-[#5A626A] shrink-0" aria-hidden="true" />
                      <span className="truncate font-mono tabular-nums">{card.data.phone}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy('phone', primaryPhone || card.data.phone)}
                      aria-label={t.publicCopyPhone}
                      className="p-1.5 rounded-md text-[#5A626A] hover:text-[#171A1D] hover:bg-[#F4F6F7] cursor-pointer shrink-0"
                    >
                      {copiedField === 'phone' ? (
                        <Check className="w-3.5 h-3.5 text-[#1E2D2A]" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                )}

                {card.data.email && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[#3D444B] min-w-0 truncate">
                      <Mail className="w-3.5 h-3.5 text-[#5A626A] shrink-0" aria-hidden="true" />
                      <span className="truncate">{card.data.email}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy('email', card.data.email)}
                      aria-label={t.publicCopyEmail}
                      className="p-1.5 rounded-md text-[#5A626A] hover:text-[#171A1D] hover:bg-[#F4F6F7] cursor-pointer shrink-0"
                    >
                      {copiedField === 'email' ? (
                        <Check className="w-3.5 h-3.5 text-[#1E2D2A]" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                )}

                {card.data.location && (
                  <div className="flex items-center gap-2 text-[#3D444B]">
                    <MapPin className="w-3.5 h-3.5 text-[#5A626A] shrink-0" aria-hidden="true" />
                    <span className="truncate">{card.data.location}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Digital Link Shortcuts */}
            {safeShortcuts.length > 0 && (
              <div className="bg-white border border-[#E2E6EA] rounded-2xl p-4 flex flex-col gap-2.5">
                <h2 className="font-display text-xs font-semibold text-[#171A1D]">
                  {t.publicQuickLinks}
                </h2>
                <div className="flex flex-col gap-2">
                  {safeShortcuts.map((shortcut) => (
                    <a
                      key={shortcut.id}
                      href={shortcut.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border border-[#DCE0E5] bg-[#FAFBFD] text-xs font-medium text-[#171A1D] hover:bg-[#F1F3F5] transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0 truncate">
                        <ShortcutKindIcon
                          kind={shortcut.kind}
                          className="w-4 h-4 text-[#1E2D2A] shrink-0"
                        />
                        <span className="truncate">{shortcut.label}</span>
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 text-[#5A626A] shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="w-full max-w-lg mx-auto px-5 pb-6 text-center">
        <button
          type="button"
          onClick={onOpenAtelier}
          className="text-[11px] text-[#5A626A] hover:text-[#171A1D] transition-colors cursor-pointer"
        >
          {t.publicPoweredBy}
        </button>
      </footer>

      {/* Public QR Code Modal with PNG Download */}
      <AnimatePresence>
        {isQrOpen && publicShareUrl && (
          <motion.div
            key="public-qr-backdrop"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: prefersReducedMotion ? 0 : 0.15}}
            className="fixed inset-0 z-50 bg-[#171A1D]/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setIsQrOpen(false)}
          >
            <motion.div
              key="public-qr-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="public-qr-title"
              initial={prefersReducedMotion ? {opacity: 1} : {opacity: 0, scale: 0.96, y: 8}}
              animate={{opacity: 1, scale: 1, y: 0}}
              exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, scale: 0.96, y: 8}}
              transition={{duration: prefersReducedMotion ? 0 : 0.16, ease: [0.16, 1, 0.3, 1]}}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs bg-white border border-[#E2E6EA] rounded-2xl p-6 shadow-xl flex flex-col items-center gap-4 text-center"
            >
              <div className="w-full flex items-start justify-between gap-2 text-left">
                <div>
                  <h2
                    id="public-qr-title"
                    className="font-display text-sm font-semibold text-[#171A1D]"
                  >
                    {t.publicQrModalTitle}
                  </h2>
                  <p className="mt-0.5 text-[11px] text-[#5A626A] leading-relaxed">
                    {t.publicQrModalDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsQrOpen(false)}
                  aria-label={t.closeLabel}
                  className="p-1.5 rounded-lg text-[#5A626A] hover:text-[#171A1D] hover:bg-[#F4F6F7] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="card-canvas-isolated bg-white p-3.5 rounded-xl border border-[#E2E6EA]">
                <QrCodeMatrix
                  value={publicShareUrl}
                  foregroundColor="#171A1D"
                  backgroundColor="#FFFFFF"
                  size={200}
                  ariaLabel={t.publicQrModalTitle}
                />
              </div>

              <span className="w-full font-mono text-[10px] text-[#5A626A] truncate">
                {publicShareUrl}
              </span>

              <button
                type="button"
                onClick={() => void handleDownloadQrPng()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E2D2A] text-xs font-semibold text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.publicQrDownloadPng}</span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
