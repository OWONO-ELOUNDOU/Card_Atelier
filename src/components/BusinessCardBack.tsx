import React from 'react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {DEFAULT_NFC_CONFIG, FONT_PAIRINGS} from '../data/palettes';
import type {
  CardDesignConfig,
  CardDimensionSpec,
  ColorPalette,
} from '../types/card';
import {sanitizeWebsiteUrl} from '../utils/sanitization';
import {getQrPayload} from '../utils/vcard';
import {BrandMark} from './BrandMark';
import {NfcWaveIcon} from './NfcIcons';
import {QrCodeMatrix} from './QrCodeMatrix';

interface BusinessCardBackProps {
  config: CardDesignConfig;
  palette: ColorPalette;
  dimension: CardDimensionSpec;
  showGuides?: boolean;
  className?: string;
}

/**
 * Renders the back face of the business card with harmonious brand signature,
 * optional live scannable vector QR code, and NFC tap indicator.
 */
export const BusinessCardBack: React.FC<BusinessCardBackProps> = React.memo(({
  config,
  palette,
  dimension,
  showGuides = false,
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const {data} = config;
  const fontPair =
    FONT_PAIRINGS.find((f) => f.id === config.fontPairingId) ?? FONT_PAIRINGS[0];

  const isInverse = config.backVariant === 'inverse';
  const startStop = isInverse ? palette.backGradientStart : palette.gradientStart;
  const endStop = isInverse ? palette.backGradientEnd : palette.gradientEnd;

  const background = config.subtleGradient
    ? `linear-gradient(135deg, ${startStop} 0%, ${endStop} 100%)`
    : startStop;

  const mainText = isInverse ? palette.backText : palette.primary;
  const mutedText = isInverse ? palette.backMutedText : palette.mutedText;
  const accentMark = isInverse
    ? palette.isDarkFront
      ? palette.secondary
      : palette.backMutedText
    : palette.secondary;

  const shortcuts = (config.linkShortcuts ?? []).filter(
    (s) => s.label.trim().length > 0 && Boolean(sanitizeWebsiteUrl(s.url)),
  );
  const nfc = config.nfcConfig ?? DEFAULT_NFC_CONFIG;
  const showNfcBadge = nfc.enabled && nfc.showBadgeOnBack;
  const tapLabel = nfc.tapInstruction.trim() || 'Tap phone to save contact';

  const qrValue = getQrPayload(data, config.qrMode, shortcuts);
  const qrForeground =
    palette.isDarkFront && isInverse
      ? '#192127'
      : isInverse
        ? palette.backGradientStart
        : palette.primary;

  return (
    <div
      className={`card-canvas-isolated relative w-full overflow-hidden select-none ${className}`}
      style={{
        aspectRatio: `${dimension.widthMm} / ${dimension.heightMm}`,
        background,
        color: mainText,
        fontFamily: fontPair.bodyFamily,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -left-16 h-60 w-60 rounded-full opacity-[0.07]"
        style={{backgroundColor: accentMark}}
      />

      <AnimatePresence>
        {showGuides && (
          <motion.div
            aria-hidden="true"
            initial={prefersReducedMotion ? false : {opacity: 0}}
            animate={{opacity: 0.6}}
            exit={prefersReducedMotion ? undefined : {opacity: 0}}
            transition={{duration: prefersReducedMotion ? 0 : 0.16}}
            className="pointer-events-none absolute inset-[5.5%] border border-dashed z-20"
            style={{borderColor: accentMark}}
          >
            <span
              className="absolute -top-4 left-0 font-mono text-[9px] tracking-tight"
              style={{color: accentMark}}
            >
              BACK SAFE ZONE · {dimension.label}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {config.includeQrOnBack ? (
        <div className="relative z-10 flex h-full items-center justify-between gap-5 px-[8.5%] py-[7.5%]">
          <div className="flex h-full flex-col justify-between min-w-0">
            <div className="flex items-center gap-3">
              <BrandMark
                emblemId={config.emblemId}
                customLogoDataUrl={config.customLogoDataUrl}
                primaryColor={mainText}
                secondaryColor={accentMark}
                size={34}
              />
              <div className="min-w-0">
                <p
                  className="text-[clamp(0.9rem,1.8vw,1.22rem)] font-semibold tracking-tight leading-tight truncate"
                  style={{color: mainText, fontFamily: fontPair.displayFamily}}
                >
                  {data.companyName || 'Company'}
                </p>
                {data.companyTagline && (
                  <p
                    className="mt-0.5 text-[clamp(0.58rem,1vw,0.72rem)] truncate"
                    style={{color: mutedText}}
                  >
                    {data.companyTagline}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1 min-w-0">
              {showNfcBadge && (
                <div className="flex items-center gap-1.5 min-w-0">
                  <NfcWaveIcon
                    color={accentMark}
                    size={13}
                    className="shrink-0"
                  />
                  <span
                    className="text-[clamp(0.5rem,0.88vw,0.64rem)] font-medium truncate"
                    style={{color: accentMark}}
                  >
                    {tapLabel}
                  </span>
                </div>
              )}

              {shortcuts.length > 0 && (
                <div
                  className="text-[clamp(0.48rem,0.82vw,0.6rem)] truncate"
                  style={{color: mutedText}}
                >
                  {shortcuts
                    .slice(0, 3)
                    .map((s) => s.label)
                    .join(' · ')}
                </div>
              )}

              <div className="flex flex-col gap-0.5 pt-0.5">
                <span
                  className="text-[clamp(0.64rem,1.1vw,0.78rem)] font-medium truncate"
                  style={{color: mainText}}
                >
                  {data.fullName}
                </span>
                <span
                  className="text-[clamp(0.56rem,0.98vw,0.68rem)] truncate"
                  style={{color: mutedText}}
                >
                  {data.website}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center shrink-0">
            <div
              className="p-2 rounded-xl border shadow-xs bg-white"
              style={{
                borderColor: isInverse
                  ? 'rgba(255,255,255,0.16)'
                  : palette.borderColor,
              }}
            >
              <QrCodeMatrix
                value={qrValue}
                foregroundColor={qrForeground}
                backgroundColor="#FFFFFF"
                size={96}
                className="w-[clamp(68px,12.5vw,104px)] h-[clamp(68px,12.5vw,104px)] block"
                ariaLabel={
                  config.qrMode === 'vcard'
                    ? `QR code containing vCard contact for ${data.fullName}`
                    : `QR code linking to ${data.website}`
                }
              />
            </div>
            <span
              className="mt-2 text-[clamp(0.52rem,0.88vw,0.64rem)] tracking-wide font-medium"
              style={{color: mutedText}}
            >
              {config.qrMode === 'vcard'
                ? 'Scan to save contact'
                : 'Scan to open website'}
            </span>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex h-full flex-col items-center justify-center text-center px-[10%] gap-2.5">
          <BrandMark
            emblemId={config.emblemId}
            customLogoDataUrl={config.customLogoDataUrl}
            primaryColor={mainText}
            secondaryColor={accentMark}
            size={42}
          />
          <div>
            <p
              className="text-[clamp(1rem,2vw,1.35rem)] font-semibold tracking-tight"
              style={{color: mainText, fontFamily: fontPair.displayFamily}}
            >
              {data.companyName || 'Company'}
            </p>
            {data.companyTagline && (
              <p
                className="mt-1 text-[clamp(0.64rem,1.08vw,0.78rem)]"
                style={{color: mutedText}}
              >
                {data.companyTagline}
              </p>
            )}
          </div>
          {showNfcBadge && (
            <div className="mt-1 flex items-center justify-center gap-1.5">
              <NfcWaveIcon color={accentMark} size={14} className="shrink-0" />
              <span
                className="text-[clamp(0.54rem,0.92vw,0.68rem)] font-medium"
                style={{color: accentMark}}
              >
                {tapLabel}
              </span>
            </div>
          )}
          {shortcuts.length > 0 && (
            <p
              className="text-[clamp(0.5rem,0.85vw,0.62rem)] max-w-full truncate"
              style={{color: mutedText}}
            >
              {shortcuts
                .slice(0, 3)
                .map((s) => s.label)
                .join(' · ')}
            </p>
          )}
        </div>
      )}
    </div>
  );
});
