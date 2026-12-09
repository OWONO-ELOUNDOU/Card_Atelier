import React from 'react';
import type {ColorPalette, QrPayloadMode} from '../types/card';

interface SpecificationsSectionProps {
  palette: ColorPalette;
  qrMode: QrPayloadMode;
  qrPayloadPreview: string;
}

/**
 * Displays print-ready color tokens, typography scale, and live encoded QR payload.
 */
export const SpecificationsSection: React.FC<SpecificationsSectionProps> = ({
  palette,
  qrMode,
  qrPayloadPreview,
}) => {
  const swatches = [
    {label: 'Primary Ink', hex: palette.primary},
    {label: 'Secondary Accent', hex: palette.secondary},
    {label: 'Gradient Start', hex: palette.gradientStart},
    {label: 'Gradient End', hex: palette.gradientEnd},
    {label: 'Back Surface', hex: palette.backGradientStart},
  ];

  return (
    <section
      id="specs"
      className="pt-14 border-t border-[#E2E6EA] flex flex-col gap-8"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-[#171A1D]">
            Print & System Specifications
          </h2>
          <p className="mt-1.5 text-sm text-[#5A626A]">
            Color tokens, typographic pairing, and live payload encoded in the back QR matrix.
          </p>
        </div>
        <span className="font-mono text-xs text-[#5A626A] tabular-nums">
          Contrast {palette.contrastRatio} · 300 DPI Vector
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Swatches & Typography */}
        <div className="lg:col-span-7 flex flex-col gap-6 bg-white border border-[#E2E6EA] rounded-2xl p-6">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#171A1D]">
              Active Palette Tokens · {palette.name}
            </h3>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3">
              {swatches.map((swatch) => (
                <div key={swatch.label} className="flex flex-col gap-2">
                  <div
                    className="h-12 w-full rounded-lg border border-black/10"
                    style={{backgroundColor: swatch.hex}}
                  />
                  <div className="flex flex-col">
                    <span className="text-[11px] font-medium text-[#171A1D]">
                      {swatch.label}
                    </span>
                    <span className="font-mono text-[11px] text-[#5A626A] tabular-nums">
                      {swatch.hex.toUpperCase()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <span className="text-[#5A626A]">Display Face</span>
              <p className="mt-1 font-display font-semibold text-[#171A1D]">
                Plus Jakarta Sans
              </p>
            </div>
            <div>
              <span className="text-[#5A626A]">Body & Contact</span>
              <p className="mt-1 font-sans font-medium text-[#171A1D]">
                DM Sans
              </p>
            </div>
            <div>
              <span className="text-[#5A626A]">Card Dimensions</span>
              <p className="mt-1 font-mono tabular-nums text-[#171A1D]">
                85 × 55 mm · 3 mm bleed
              </p>
            </div>
          </div>
        </div>

        {/* Live QR Payload Inspector */}
        <div className="lg:col-span-5 bg-white border border-[#E2E6EA] rounded-2xl p-6 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#171A1D]">
              Encoded QR Payload
            </h3>
            <span className="font-mono text-[11px] text-[#5A626A]">
              {qrMode === 'vcard' ? 'vCard 3.0' : 'HTTPS URL'}
            </span>
          </div>
          <pre className="flex-1 rounded-xl bg-[#F6F7F8] border border-[#E6E9ED] p-4 font-mono text-[11px] leading-relaxed text-[#2D343B] overflow-x-auto whitespace-pre-wrap break-all">
            {qrPayloadPreview}
          </pre>
        </div>
      </div>
    </section>
  );
};
