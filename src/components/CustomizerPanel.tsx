import React from 'react';
import {Download, Printer, RotateCcw} from 'lucide-react';
import type {
  BusinessCardData,
  CardBackVariant,
  ColorPalette,
  QrPayloadMode,
} from '../types/card';
import {sanitizeText} from '../utils/sanitization';

interface CustomizerPanelProps {
  data: BusinessCardData;
  onDataChange: (next: BusinessCardData) => void;
  palettes: ColorPalette[];
  selectedPaletteId: string;
  onPaletteChange: (id: string) => void;
  backVariant: CardBackVariant;
  onBackVariantChange: (variant: CardBackVariant) => void;
  qrMode: QrPayloadMode;
  onQrModeChange: (mode: QrPayloadMode) => void;
  onExportFrontSvg: () => void;
  onExportBackSvg: () => void;
  onDownloadVCard: () => void;
  onPrint: () => void;
  onReset: () => void;
}

interface FieldConfig {
  key: keyof BusinessCardData;
  label: string;
  type?: 'text' | 'email';
  maxLength?: number;
}

const IDENTITY_FIELDS: FieldConfig[] = [
  {key: 'fullName', label: 'Full Name', maxLength: 60},
  {key: 'primaryRole', label: 'Primary Role', maxLength: 60},
  {key: 'secondaryRole', label: 'Secondary Role', maxLength: 60},
  {key: 'companyName', label: 'Company Name', maxLength: 50},
  {key: 'companyTagline', label: 'Company Tagline', maxLength: 70},
];

const CONTACT_FIELDS: FieldConfig[] = [
  {key: 'phone', label: 'Phone Numbers', maxLength: 50},
  {key: 'email', label: 'Email Address', type: 'email', maxLength: 80},
  {key: 'location', label: 'City & Country', maxLength: 60},
  {key: 'website', label: 'Website URL', maxLength: 80},
];

/**
 * Clean flat configuration panel for selecting harmonious color palettes,
 * configuring the back QR payload, editing card details, and exporting print-ready assets.
 */
export const CustomizerPanel: React.FC<CustomizerPanelProps> = ({
  data,
  onDataChange,
  palettes,
  selectedPaletteId,
  onPaletteChange,
  backVariant,
  onBackVariantChange,
  qrMode,
  onQrModeChange,
  onExportFrontSvg,
  onExportBackSvg,
  onDownloadVCard,
  onPrint,
  onReset,
}) => {
  const handleFieldChange = (
    key: keyof BusinessCardData,
    rawValue: string,
    maxLength = 80,
  ) => {
    onDataChange({
      ...data,
      [key]: sanitizeText(rawValue, maxLength),
    });
  };

  return (
    <aside
      id="customize"
      aria-label="Card customization controls"
      className="bg-white border border-[#E2E6EA] rounded-2xl p-6 flex flex-col gap-7"
    >
      {/* Palette Selection */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-[#171A1D]">
            Harmonious Color Palette
          </h3>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A626A] hover:text-[#171A1D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
          {palettes.map((palette) => {
            const isSelected = palette.id === selectedPaletteId;
            return (
              <button
                key={palette.id}
                type="button"
                onClick={() => onPaletteChange(palette.id)}
                aria-pressed={isSelected}
                className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                  isSelected
                    ? 'border-[#1E2D2A] bg-[#F5F7F6]'
                    : 'border-[#E6E9ED] bg-white hover:border-[#C5CCD3]'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#171A1D] truncate">
                    {palette.name}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#5A626A] truncate">
                    {palette.description}
                  </div>
                </div>

                {/* Solid Swatch Preview */}
                <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                  <span
                    className="w-4 h-4 rounded-sm border border-black/10"
                    style={{backgroundColor: palette.gradientStart}}
                  />
                  <span
                    className="w-4 h-4 rounded-sm border border-black/10"
                    style={{backgroundColor: palette.secondary}}
                  />
                  <span
                    className="w-4 h-4 rounded-sm border border-black/10"
                    style={{backgroundColor: palette.primary}}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="h-px bg-[#ECEFF2]" />

      {/* Back Face & QR Behavior */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-[#171A1D]">
            Back Finish
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]">
            <button
              type="button"
              onClick={() => onBackVariantChange('inverse')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                backVariant === 'inverse'
                  ? 'bg-white text-[#171A1D] shadow-xs'
                  : 'text-[#5A626A] hover:text-[#171A1D]'
              }`}
            >
              Contrast
            </button>
            <button
              type="button"
              onClick={() => onBackVariantChange('tonal')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                backVariant === 'tonal'
                  ? 'bg-white text-[#171A1D] shadow-xs'
                  : 'text-[#5A626A] hover:text-[#171A1D]'
              }`}
            >
              Tonal
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-semibold text-[#171A1D]">
            QR Code Target
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]">
            <button
              type="button"
              onClick={() => onQrModeChange('vcard')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                qrMode === 'vcard'
                  ? 'bg-white text-[#171A1D] shadow-xs'
                  : 'text-[#5A626A] hover:text-[#171A1D]'
              }`}
            >
              vCard
            </button>
            <button
              type="button"
              onClick={() => onQrModeChange('website')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                qrMode === 'website'
                  ? 'bg-white text-[#171A1D] shadow-xs'
                  : 'text-[#5A626A] hover:text-[#171A1D]'
              }`}
            >
              Website
            </button>
          </div>
        </div>
      </section>

      <div className="h-px bg-[#ECEFF2]" />

      {/* Identity & Role Inputs */}
      <section className="flex flex-col gap-3">
        <h3 className="font-display text-sm font-semibold text-[#171A1D]">
          Identity & Brand
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {IDENTITY_FIELDS.map((field) => (
            <label
              key={field.key}
              className={`flex flex-col gap-1 ${
                field.key === 'companyTagline' || field.key === 'fullName'
                  ? 'sm:col-span-2'
                  : ''
              }`}
            >
              <span className="text-xs font-medium text-[#4D555E]">
                {field.label}
              </span>
              <input
                type={field.type ?? 'text'}
                value={data[field.key]}
                maxLength={field.maxLength}
                onChange={(e) =>
                  handleFieldChange(field.key, e.target.value, field.maxLength)
                }
                className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
              />
            </label>
          ))}
        </div>
      </section>

      <div className="h-px bg-[#ECEFF2]" />

      {/* Contact Inputs */}
      <section className="flex flex-col gap-3">
        <h3 className="font-display text-sm font-semibold text-[#171A1D]">
          Contact Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {CONTACT_FIELDS.map((field) => (
            <label key={field.key} className="flex flex-col gap-1">
              <span className="text-xs font-medium text-[#4D555E]">
                {field.label}
              </span>
              <input
                type={field.type ?? 'text'}
                value={data[field.key]}
                maxLength={field.maxLength}
                onChange={(e) =>
                  handleFieldChange(field.key, e.target.value, field.maxLength)
                }
                className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
              />
            </label>
          ))}
        </div>
      </section>

      <div className="h-px bg-[#ECEFF2]" />

      {/* Export & Print Actions */}
      <section className="flex flex-col gap-2.5">
        <h3 className="font-display text-sm font-semibold text-[#171A1D]">
          Production Exports
        </h3>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onExportFrontSvg}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Front SVG</span>
          </button>
          <button
            type="button"
            onClick={onExportBackSvg}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back SVG</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onDownloadVCard}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save vCard</span>
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Print 85×55 mm</span>
          </button>
        </div>
      </section>
    </aside>
  );
};
