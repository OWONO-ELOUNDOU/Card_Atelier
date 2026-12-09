import React from 'react';
import type {
  BusinessCardData,
  CardBackVariant,
  ColorPalette,
  QrPayloadMode,
} from '../types/card';
import {getQrPayload} from '../utils/vcard';
import {BrandMark} from './BrandMark';
import {QrCodeMatrix} from './QrCodeMatrix';

interface BusinessCardBackProps {
  data: BusinessCardData;
  palette: ColorPalette;
  backVariant: CardBackVariant;
  qrMode: QrPayloadMode;
  showGuides?: boolean;
  className?: string;
}

/**
 * Renders the back face of the redesigned business card with harmonious brand mark
 * and a live scannable vector QR code.
 */
export const BusinessCardBack: React.FC<BusinessCardBackProps> = ({
  data,
  palette,
  backVariant,
  qrMode,
  showGuides = false,
  className = '',
}) => {
  const isInverse = backVariant === 'inverse';

  const background = isInverse
    ? `linear-gradient(135deg, ${palette.backGradientStart} 0%, ${palette.backGradientEnd} 100%)`
    : `linear-gradient(135deg, ${palette.gradientStart} 0%, ${palette.gradientEnd} 100%)`;

  const mainText = isInverse ? palette.backText : palette.primary;
  const mutedText = isInverse ? palette.backMutedText : palette.mutedText;
  const accentMark = isInverse
    ? palette.isDarkFront
      ? palette.secondary
      : palette.backMutedText
    : palette.secondary;

  const qrValue = getQrPayload(data, qrMode);

  // High-contrast QR module foreground & background for reliable smartphone scanning
  const qrForeground = palette.isDarkFront && isInverse ? '#192127' : isInverse ? palette.backGradientStart : palette.primary;
  const qrBoxBg = '#FFFFFF';

  return (
    <div
      className={`relative w-full aspect-[85/55] overflow-hidden select-none ${className}`}
      style={{
        background,
        color: mainText,
      }}
    >
      {/* Subtle architectural corner circle */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -left-16 h-60 w-60 rounded-full opacity-[0.07]"
        style={{backgroundColor: accentMark}}
      />

      {showGuides && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[5.5%] border border-dashed z-20"
          style={{borderColor: accentMark, opacity: 0.55}}
        >
          <span
            className="absolute -top-4 left-0 font-mono text-[9px] tracking-tight"
            style={{color: accentMark}}
          >
            BACK SAFE AREA · 85 × 55 mm
          </span>
        </div>
      )}

      <div className="relative z-10 flex h-full items-center justify-between gap-6 px-[8.5%] py-[7.5%]">
        {/* Left Zone: Brand Emblem & Signature */}
        <div className="flex h-full flex-col justify-between min-w-0">
          <div className="flex items-center gap-3">
            <BrandMark
              primaryColor={mainText}
              secondaryColor={accentMark}
              size={34}
            />
            <div className="min-w-0">
              <p
                className="font-display text-[clamp(0.95rem,1.9vw,1.25rem)] font-semibold tracking-tight leading-tight truncate"
                style={{color: mainText}}
              >
                {data.companyName || 'Korsa Systems'}
              </p>
              <p
                className="mt-0.5 text-[clamp(0.62rem,1.05vw,0.75rem)] truncate"
                style={{color: mutedText}}
              >
                {data.companyTagline}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <span
              className="text-[clamp(0.66rem,1.15vw,0.8rem)] font-medium truncate"
              style={{color: mainText}}
            >
              {data.fullName}
            </span>
            <span
              className="text-[clamp(0.58rem,1vw,0.7rem)] truncate"
              style={{color: mutedText}}
            >
              {data.website}
            </span>
          </div>
        </div>

        {/* Right Zone: Scannable Vector QR Code Frame */}
        <div className="flex flex-col items-center shrink-0">
          <div
            className="p-2 rounded-xl border shadow-xs"
            style={{
              backgroundColor: qrBoxBg,
              borderColor: isInverse ? 'rgba(255,255,255,0.16)' : palette.borderColor,
            }}
          >
            <QrCodeMatrix
              value={qrValue}
              foregroundColor={qrForeground}
              backgroundColor={qrBoxBg}
              size={96}
              className="w-[clamp(74px,13vw,106px)] h-[clamp(74px,13vw,106px)] block"
              ariaLabel={
                qrMode === 'vcard'
                  ? `QR code containing vCard contact for ${data.fullName}`
                  : `QR code linking to ${data.website}`
              }
            />
          </div>
          <span
            className="mt-2 text-[clamp(0.55rem,0.9vw,0.66rem)] tracking-wide font-medium"
            style={{color: mutedText}}
          >
            {qrMode === 'vcard' ? 'Scan to save contact' : 'Scan to open website'}
          </span>
        </div>
      </div>
    </div>
  );
};
