import React from 'react';
import {Globe, Mail, MapPin, Phone} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {FONT_PAIRINGS} from '../data/palettes';
import type {
  CardDesignConfig,
  CardDimensionSpec,
  ColorPalette,
} from '../types/card';
import {BrandMark} from './BrandMark';
import {CardAvatar} from './CardAvatar';
import {isSafeRasterDataUrl} from '../utils/sanitization';

interface BusinessCardFrontProps {
  config: CardDesignConfig;
  palette: ColorPalette;
  dimension: CardDimensionSpec;
  showGuides?: boolean;
  className?: string;
}

/**
 * Renders the front face of any customized or redesigned business card
 * honoring exact aspect ratio, layout template, typography pairing, and logo.
 */
export const BusinessCardFront: React.FC<BusinessCardFrontProps> = React.memo(({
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

  const cardBackground = config.subtleGradient
    ? `linear-gradient(135deg, ${palette.gradientStart} 0%, ${palette.gradientEnd} 100%)`
    : palette.gradientStart;

  const isSquare = dimension.id === 'square-modern';
  const hasAvatar = isSafeRasterDataUrl(config.customAvatarDataUrl);

  return (
    <div
      className={`card-canvas-isolated relative w-full overflow-hidden select-none ${className}`}
      style={{
        aspectRatio: `${dimension.widthMm} / ${dimension.heightMm}`,
        background: cardBackground,
        color: palette.primary,
        fontFamily: fontPair.bodyFamily,
      }}
    >
      {/* Subtle tonal corner accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full opacity-[0.06]"
        style={{backgroundColor: palette.secondary}}
      />

      {/* Safe Margin Print Guides */}
      <AnimatePresence>
        {showGuides && (
          <motion.div
            aria-hidden="true"
            initial={prefersReducedMotion ? false : {opacity: 0}}
            animate={{opacity: 0.6}}
            exit={prefersReducedMotion ? undefined : {opacity: 0}}
            transition={{duration: prefersReducedMotion ? 0 : 0.16}}
            className="pointer-events-none absolute inset-[5.5%] border border-dashed z-20"
            style={{borderColor: palette.secondary}}
          >
            <span
              className="absolute -top-4 left-0 font-mono text-[9px] tracking-tight"
              style={{color: palette.secondary}}
            >
              SAFE ZONE · {dimension.label} · {dimension.bleedMm} mm BLEED
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Layout 1: Minimalist Split (Default) */}
      {config.layoutId === 'minimal-split' && (
        <div className="relative z-10 flex h-full flex-col justify-between p-[7.5%]">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-[3.5%] min-w-0 flex-1">
              {hasAvatar && (
                <CardAvatar
                  src={config.customAvatarDataUrl}
                  avatarStyle={config.avatarStyle}
                  palette={palette}
                  alt={data.fullName || 'Profile portrait'}
                  className={isSquare ? 'w-[22%]' : 'w-[18%]'}
                />
              )}
              <div className="min-w-0">
                <h2
                  className="text-[clamp(1rem,2.2vw,1.42rem)] font-semibold tracking-tight leading-tight truncate"
                  style={{color: palette.primary, fontFamily: fontPair.displayFamily}}
                >
                  {data.fullName || 'Your Name'}
                </h2>
                <div
                  className="mt-1.5 flex flex-col gap-0.5 text-[clamp(0.65rem,1.2vw,0.8rem)] leading-snug"
                  style={{color: palette.mutedText}}
                >
                  {data.primaryRole && (
                    <span className="font-medium truncate" style={{color: palette.secondary}}>
                      {data.primaryRole}
                    </span>
                  )}
                  {data.secondaryRole && (
                    <span className="truncate">{data.secondaryRole}</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 pt-0.5">
              <div className="flex flex-col text-right">
                <span
                  className="text-[clamp(0.72rem,1.25vw,0.9rem)] font-semibold tracking-tight leading-none"
                  style={{color: palette.primary, fontFamily: fontPair.displayFamily}}
                >
                  {data.companyName || 'Company'}
                </span>
                {data.companyTagline && (
                  <span
                    className="mt-1 text-[clamp(0.48rem,0.82vw,0.6rem)] tracking-wide"
                    style={{color: palette.mutedText}}
                  >
                    {data.companyTagline}
                  </span>
                )}
              </div>
              <BrandMark
                emblemId={config.emblemId}
                customLogoDataUrl={config.customLogoDataUrl}
                primaryColor={palette.primary}
                secondaryColor={palette.secondary}
                size={26}
              />
            </div>
          </div>

          <div
            aria-hidden="true"
            className="w-full h-px my-auto"
            style={{backgroundColor: palette.borderColor}}
          />

          <div
            className={`grid ${
              isSquare ? 'grid-cols-1 gap-y-1.5' : 'grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2'
            } text-[clamp(0.6rem,1.1vw,0.76rem)]`}
          >
            {data.phone && (
              <div className="flex items-center gap-2 min-w-0">
                <Phone className="w-3.5 h-3.5 shrink-0" strokeWidth={1.65} style={{color: palette.secondary}} aria-hidden="true" />
                <span className="font-mono tabular-nums truncate" style={{color: palette.primary}}>
                  {data.phone}
                </span>
              </div>
            )}
            {data.email && (
              <div className="flex items-center gap-2 min-w-0">
                <Mail className="w-3.5 h-3.5 shrink-0" strokeWidth={1.65} style={{color: palette.secondary}} aria-hidden="true" />
                <span className="truncate" style={{color: palette.primary}}>
                  {data.email}
                </span>
              </div>
            )}
            {data.location && (
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-3.5 h-3.5 shrink-0" strokeWidth={1.65} style={{color: palette.secondary}} aria-hidden="true" />
                <span className="truncate" style={{color: palette.mutedText}}>
                  {data.location}
                </span>
              </div>
            )}
            {data.website && (
              <div className="flex items-center gap-2 min-w-0">
                <Globe className="w-3.5 h-3.5 shrink-0" strokeWidth={1.65} style={{color: palette.secondary}} aria-hidden="true" />
                <span className="truncate" style={{color: palette.mutedText}}>
                  {data.website}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Layout 2: Architectural Asymmetric */}
      {config.layoutId === 'architectural' && (
        <div className="relative z-10 flex h-full flex-col justify-between p-[7.5%]">
          <div className="flex items-center gap-2.5">
            <BrandMark
              emblemId={config.emblemId}
              customLogoDataUrl={config.customLogoDataUrl}
              primaryColor={palette.primary}
              secondaryColor={palette.secondary}
              size={28}
            />
            <div className="min-w-0">
              <p
                className="text-[clamp(0.75rem,1.35vw,0.95rem)] font-semibold tracking-tight leading-none truncate"
                style={{color: palette.primary, fontFamily: fontPair.displayFamily}}
              >
                {data.companyName || 'Company'}
              </p>
              {data.companyTagline && (
                <p
                  className="mt-1 text-[clamp(0.5rem,0.85vw,0.62rem)] truncate"
                  style={{color: palette.mutedText}}
                >
                  {data.companyTagline}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="w-full h-px" style={{backgroundColor: palette.borderColor}} />
            <div className="flex items-end justify-between gap-4">
              <div className="flex items-center gap-[4%] min-w-0 flex-1">
                {hasAvatar && (
                  <CardAvatar
                    src={config.customAvatarDataUrl}
                    avatarStyle={config.avatarStyle}
                    palette={palette}
                    alt={data.fullName || 'Profile portrait'}
                    className={isSquare ? 'w-[24%]' : 'w-[21%]'}
                  />
                )}
                <div className="min-w-0">
                  <h2
                    className="text-[clamp(0.95rem,2vw,1.32rem)] font-semibold tracking-tight leading-tight truncate"
                    style={{color: palette.primary, fontFamily: fontPair.displayFamily}}
                  >
                    {data.fullName || 'Your Name'}
                  </h2>
                  <p
                    className="mt-1 text-[clamp(0.62rem,1.1vw,0.76rem)] font-medium truncate"
                    style={{color: palette.secondary}}
                  >
                    {data.primaryRole}
                  </p>
                  {data.secondaryRole && (
                    <p
                      className="text-[clamp(0.58rem,1vw,0.7rem)] truncate"
                      style={{color: palette.mutedText}}
                    >
                      {data.secondaryRole}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col items-end gap-1 text-[clamp(0.56rem,0.98vw,0.7rem)] text-right shrink-0 max-w-[52%]">
                {data.phone && (
                  <span className="font-mono tabular-nums truncate w-full" style={{color: palette.primary}}>
                    {data.phone}
                  </span>
                )}
                {data.email && (
                  <span className="truncate w-full" style={{color: palette.primary}}>
                    {data.email}
                  </span>
                )}
                {data.location && (
                  <span className="truncate w-full" style={{color: palette.mutedText}}>
                    {data.location}
                  </span>
                )}
                {data.website && (
                  <span className="truncate w-full" style={{color: palette.mutedText}}>
                    {data.website}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Layout 3: Centered Editorial */}
      {config.layoutId === 'centered-editorial' && (
        <div className="relative z-10 flex h-full flex-col items-center justify-between text-center p-[7.5%]">
          <div className="flex flex-col items-center gap-1.5">
            <BrandMark
              emblemId={config.emblemId}
              customLogoDataUrl={config.customLogoDataUrl}
              primaryColor={palette.primary}
              secondaryColor={palette.secondary}
              size={26}
            />
            <span
              className="text-[clamp(0.68rem,1.15vw,0.82rem)] font-semibold tracking-tight"
              style={{color: palette.primary, fontFamily: fontPair.displayFamily}}
            >
              {data.companyName || 'Company'}
            </span>
          </div>

          <div className="min-w-0 max-w-full flex flex-col items-center">
            {hasAvatar && (
              <CardAvatar
                src={config.customAvatarDataUrl}
                avatarStyle={config.avatarStyle}
                palette={palette}
                alt={data.fullName || 'Profile portrait'}
                className={isSquare ? 'w-[18%] mb-2' : 'w-[13.5%] mb-1.5'}
              />
            )}
            <h2
              className="text-[clamp(1rem,2.1vw,1.38rem)] font-semibold tracking-tight leading-tight truncate max-w-full"
              style={{color: palette.primary, fontFamily: fontPair.displayFamily}}
            >
              {data.fullName || 'Your Name'}
            </h2>
            <p
              className="mt-1 text-[clamp(0.62rem,1.1vw,0.76rem)] font-medium truncate max-w-full"
              style={{color: palette.secondary}}
            >
              {[data.primaryRole, data.secondaryRole].filter(Boolean).join(' · ')}
            </p>
          </div>

          <div className="w-full flex flex-col items-center gap-2">
            <div className="w-full h-px" style={{backgroundColor: palette.borderColor}} />
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[clamp(0.56rem,0.98vw,0.68rem)]">
              {data.phone && (
                <span className="font-mono tabular-nums" style={{color: palette.primary}}>
                  {data.phone}
                </span>
              )}
              {data.email && <span style={{color: palette.primary}}>{data.email}</span>}
              {data.location && <span style={{color: palette.mutedText}}>{data.location}</span>}
              {data.website && <span style={{color: palette.mutedText}}>{data.website}</span>}
            </div>
          </div>
        </div>
      )}

      {/* Layout 4: Executive Two-Column */}
      {config.layoutId === 'executive-column' && (
        <div className="relative z-10 grid h-full grid-cols-12 gap-4 p-[7.5%]">
          <div className="col-span-6 flex flex-col justify-between min-w-0 pr-2">
            <div className="flex items-center gap-2">
              <BrandMark
                emblemId={config.emblemId}
                customLogoDataUrl={config.customLogoDataUrl}
                primaryColor={palette.primary}
                secondaryColor={palette.secondary}
                size={24}
              />
              <span
                className="text-[clamp(0.68rem,1.2vw,0.86rem)] font-semibold tracking-tight truncate"
                style={{color: palette.primary, fontFamily: fontPair.displayFamily}}
              >
                {data.companyName || 'Company'}
              </span>
            </div>

            <div className="min-w-0 flex flex-col items-start">
              {hasAvatar && (
                <CardAvatar
                  src={config.customAvatarDataUrl}
                  avatarStyle={config.avatarStyle}
                  palette={palette}
                  alt={data.fullName || 'Profile portrait'}
                  className={isSquare ? 'w-[30%] mb-2' : 'w-[28%] mb-2'}
                />
              )}
              <h2
                className="text-[clamp(0.95rem,1.9vw,1.3rem)] font-semibold tracking-tight leading-tight truncate max-w-full"
                style={{color: palette.primary, fontFamily: fontPair.displayFamily}}
              >
                {data.fullName || 'Your Name'}
              </h2>
              <p
                className="mt-1 text-[clamp(0.6rem,1.05vw,0.74rem)] font-medium truncate max-w-full"
                style={{color: palette.secondary}}
              >
                {data.primaryRole}
              </p>
              {data.secondaryRole && (
                <p
                  className="text-[clamp(0.56rem,0.95vw,0.68rem)] truncate max-w-full"
                  style={{color: palette.mutedText}}
                >
                  {data.secondaryRole}
                </p>
              )}
            </div>
          </div>

          <div
            className="col-span-6 border-l pl-4 flex flex-col justify-center gap-2 text-[clamp(0.58rem,1.02vw,0.72rem)] min-w-0"
            style={{borderColor: palette.borderColor}}
          >
            {data.phone && (
              <div className="flex items-center gap-2 min-w-0">
                <Phone className="w-3 h-3 shrink-0" strokeWidth={1.65} style={{color: palette.secondary}} aria-hidden="true" />
                <span className="font-mono tabular-nums truncate" style={{color: palette.primary}}>
                  {data.phone}
                </span>
              </div>
            )}
            {data.email && (
              <div className="flex items-center gap-2 min-w-0">
                <Mail className="w-3 h-3 shrink-0" strokeWidth={1.65} style={{color: palette.secondary}} aria-hidden="true" />
                <span className="truncate" style={{color: palette.primary}}>
                  {data.email}
                </span>
              </div>
            )}
            {data.location && (
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-3 h-3 shrink-0" strokeWidth={1.65} style={{color: palette.secondary}} aria-hidden="true" />
                <span className="truncate" style={{color: palette.mutedText}}>
                  {data.location}
                </span>
              </div>
            )}
            {data.website && (
              <div className="flex items-center gap-2 min-w-0">
                <Globe className="w-3 h-3 shrink-0" strokeWidth={1.65} style={{color: palette.secondary}} aria-hidden="true" />
                <span className="truncate" style={{color: palette.mutedText}}>
                  {data.website}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
});
