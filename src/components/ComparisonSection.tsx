import React, {useState} from 'react';
import {ArrowRight} from 'lucide-react';
import type {BusinessCardData, ColorPalette} from '../types/card';
import {BusinessCardFront} from './BusinessCardFront';

interface ComparisonSectionProps {
  data: BusinessCardData;
  palette: ColorPalette;
}

const REDESIGN_NOTES = [
  {
    index: '01.',
    title: 'Soft Harmonious Palette',
    detail:
      'Replaced high-saturation cobalt blue and harsh orange triangles with calm desaturated primary and secondary tones balanced over a subtle tonal paper gradient.',
  },
  {
    index: '02.',
    title: 'Original Brand Identity',
    detail:
      'Retired the previous company name and square-node mark in favor of an architectural interlocking emblem and refined wordmark with clean spatial balance.',
  },
  {
    index: '03.',
    title: 'Minimalist Grid & Negative Space',
    detail:
      'Eliminated diagonal geometric wedges behind text so name, roles, and contact channels sit inside an unobstructed, high-legibility layout.',
  },
  {
    index: '04.',
    title: 'Consistent Vector Iconography',
    detail:
      'Aligned four uniform 1.65px-stroke vector icons for phone, email, location, and web URL using tabular numerals for rapid visual scanning.',
  },
  {
    index: '05.',
    title: 'Scannable Back QR Code',
    detail:
      'Added a dedicated back face pairing the new emblem with a real vector QR code encoding full vCard 3.0 contact details for instant mobile saving.',
  },
];

/**
 * Displays a visual side-by-side comparison between the original card photo
 * and the redesigned minimalist business card alongside editorial design notes.
 */
export const ComparisonSection: React.FC<ComparisonSectionProps> = ({
  data,
  palette,
}) => {
  const [imageError, setImageError] = useState(false);

  return (
    <section
      id="comparison"
      className="pt-14 border-t border-[#E2E6EA] flex flex-col gap-10"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#171A1D]">
            Before & After Redesign
          </h2>
          <p className="mt-1.5 text-sm text-[#5A626A] max-w-2xl">
            Visual comparison between the original printed card and the new minimalist identity.
          </p>
        </div>
        <span className="text-xs text-[#5A626A] font-mono tabular-nums whitespace-nowrap">
          ISO/IEC 7810 · 85 × 55 mm
        </span>
      </div>

      {/* Visual Comparison Pair */}
      <div className="grid grid-cols-1 lg:grid-cols-11 gap-6 items-center">
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="rounded-xl overflow-hidden border border-[#DDE1E6] bg-[#EAECEF] aspect-[85/55]">
            {!imageError ? (
              <img
                src="/assets/aistudio/IMG_20261209_174005_430_47700102_59ff751d.jpg"
                alt="Original business card with orange and blue diagonal shapes"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-6 text-center text-xs text-[#5A626A]">
                Original business card reference image
              </div>
            )}
          </div>
          <div className="flex items-center justify-between text-xs text-[#5A626A]">
            <span className="font-medium text-[#171A1D]">Original Reference</span>
            <span>Harsh orange & blue · Legacy mark</span>
          </div>
        </div>

        <div className="lg:col-span-1 flex justify-center py-1">
          <div className="w-9 h-9 rounded-full border border-[#DDE1E6] bg-white flex items-center justify-center text-[#5A626A]">
            <ArrowRight className="w-4 h-4 rotate-90 lg:rotate-0" aria-hidden="true" />
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="rounded-xl overflow-hidden border border-black/8 shadow-[0_14px_34px_-12px_rgba(18,24,28,0.16)]">
            <BusinessCardFront data={data} palette={palette} />
          </div>
          <div className="flex items-center justify-between text-xs text-[#5A626A]">
            <span className="font-medium text-[#171A1D]">Redesigned Front</span>
            <span>{palette.name} · Subtle gradient & vector grid</span>
          </div>
        </div>
      </div>

      {/* Editorial Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 pt-4">
        {REDESIGN_NOTES.map((item) => (
          <div
            key={item.index}
            className="border-t border-[#E2E6EA] pt-4 flex flex-col gap-2"
          >
            <span className="font-mono text-xs font-medium text-[#5D7D74] tabular-nums">
              {item.index}
            </span>
            <h3 className="font-display text-sm font-semibold text-[#171A1D]">
              {item.title}
            </h3>
            <p className="text-xs leading-relaxed text-[#5A626A]">
              {item.detail}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};
