import React from 'react';
import {Globe, Mail, MapPin, Phone} from 'lucide-react';
import type {BusinessCardData, ColorPalette} from '../types/card';
import {BrandMark} from './BrandMark';

interface BusinessCardFrontProps {
  data: BusinessCardData;
  palette: ColorPalette;
  showGuides?: boolean;
  className?: string;
}

/**
 * Renders the front face of the redesigned minimalist business card
 * at ISO 85:55 proportions with a subtle tonal gradient canvas and vector contact icons.
 */
export const BusinessCardFront: React.FC<BusinessCardFrontProps> = ({
  data,
  palette,
  showGuides = false,
  className = '',
}) => {
  const cardBackground = `linear-gradient(135deg, ${palette.gradientStart} 0%, ${palette.gradientEnd} 100%)`;

  return (
    <div
      className={`relative w-full aspect-[85/55] overflow-hidden select-none ${className}`}
      style={{
        background: cardBackground,
        color: palette.primary,
      }}
    >
      {/* Subtle architectural tonal corner glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full opacity-[0.07]"
        style={{backgroundColor: palette.secondary}}
      />

      {/* Print Bleed & Safe Zone Overlay */}
      {showGuides && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[5.5%] border border-dashed z-20"
          style={{borderColor: palette.secondary, opacity: 0.55}}
        >
          <span
            className="absolute -top-4 left-0 font-mono text-[9px] tracking-tight"
            style={{color: palette.secondary}}
          >
            SAFE AREA · 85 × 55 mm
          </span>
        </div>
      )}

      {/* Main Card Content Grid */}
      <div className="relative z-10 flex h-full flex-col justify-between p-[7.5%]">
        {/* Top Row: Identity & New Brand Mark */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              className="font-display text-[clamp(1.05rem,2.3vw,1.45rem)] font-semibold tracking-tight leading-tight truncate"
              style={{color: palette.primary}}
            >
              {data.fullName || 'Hermann Owono'}
            </h2>
            <div
              className="mt-1.5 flex flex-col gap-0.5 text-[clamp(0.68rem,1.25vw,0.82rem)] leading-snug"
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

          <div className="flex items-center gap-2 shrink-0 pt-0.5">
            <BrandMark
              primaryColor={palette.primary}
              secondaryColor={palette.secondary}
              size={26}
            />
            <div className="flex flex-col text-right">
              <span
                className="font-display text-[clamp(0.75rem,1.3vw,0.92rem)] font-semibold tracking-tight leading-none"
                style={{color: palette.primary}}
              >
                {data.companyName || 'Korsa Systems'}
              </span>
              <span
                className="mt-1 text-[clamp(0.5rem,0.85vw,0.62rem)] tracking-wide"
                style={{color: palette.mutedText}}
              >
                {data.companyTagline}
              </span>
            </div>
          </div>
        </div>

        {/* Minimalist Hairline Separator */}
        <div
          aria-hidden="true"
          className="w-full h-px my-auto"
          style={{backgroundColor: palette.borderColor}}
        />

        {/* Bottom Zone: Clean 2-Column Contact Matrix with Vector Icons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2 text-[clamp(0.64rem,1.15vw,0.78rem)]">
          <div className="flex items-center gap-2 min-w-0">
            <Phone
              className="w-3.5 h-3.5 shrink-0"
              strokeWidth={1.65}
              style={{color: palette.secondary}}
              aria-hidden="true"
            />
            <span className="font-mono tabular-nums truncate" style={{color: palette.primary}}>
              {data.phone}
            </span>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <Mail
              className="w-3.5 h-3.5 shrink-0"
              strokeWidth={1.65}
              style={{color: palette.secondary}}
              aria-hidden="true"
            />
            <span className="truncate" style={{color: palette.primary}}>
              {data.email}
            </span>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <MapPin
              className="w-3.5 h-3.5 shrink-0"
              strokeWidth={1.65}
              style={{color: palette.secondary}}
              aria-hidden="true"
            />
            <span className="truncate" style={{color: palette.mutedText}}>
              {data.location}
            </span>
          </div>

          <div className="flex items-center gap-2 min-w-0">
            <Globe
              className="w-3.5 h-3.5 shrink-0"
              strokeWidth={1.65}
              style={{color: palette.secondary}}
              aria-hidden="true"
            />
            <span className="truncate" style={{color: palette.mutedText}}>
              {data.website}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
