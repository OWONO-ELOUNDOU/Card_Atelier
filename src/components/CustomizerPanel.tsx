import React, {useRef, useState} from 'react';
import {Download, ImagePlus, Printer, RotateCcw, Trash2} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {
  CARD_DIMENSIONS,
  CARD_LAYOUTS,
  CURATED_PALETTES,
  FONT_PAIRINGS,
} from '../data/palettes';
import type {
  BrandEmblemId,
  BusinessCardData,
  CardDesignConfig,
  CardDimensionSpec,
  ColorPalette,
} from '../types/card';
import {buildCustomPalette, optimizeLogoImageFile} from '../utils/colorTools';
import {sanitizeText, validateImageUpload} from '../utils/sanitization';
import {BrandMark} from './BrandMark';

interface CustomizerPanelProps {
  config: CardDesignConfig;
  activePalette: ColorPalette;
  activeDimension: CardDimensionSpec;
  onUpdateConfig: (updater: (prev: CardDesignConfig) => CardDesignConfig) => void;
  onExportFrontSvg: () => void;
  onExportBackSvg: () => void;
  onExportFrontPng: () => void;
  onExportBackPng: () => void;
  onDownloadVCard: () => void;
  onOpenPrintTab: () => void;
  onResetCurrent: () => void;
  isExportingPng: boolean;
}

type InspectorTab = 'content' | 'design' | 'export';

const EMBLEM_OPTIONS: {id: BrandEmblemId; label: string}[] = [
  {id: 'aperture', label: 'Aperture'},
  {id: 'prism', label: 'Prism'},
  {id: 'monolith', label: 'Monolith'},
  {id: 'lattice', label: 'Lattice'},
];

const IDENTITY_FIELDS: {
  key: keyof BusinessCardData;
  label: string;
  maxLength: number;
}[] = [
  {key: 'fullName', label: 'Full Name', maxLength: 60},
  {key: 'primaryRole', label: 'Primary Role', maxLength: 60},
  {key: 'secondaryRole', label: 'Secondary Role', maxLength: 60},
  {key: 'companyName', label: 'Company Name', maxLength: 50},
  {key: 'companyTagline', label: 'Company Tagline', maxLength: 70},
];

const CONTACT_FIELDS: {
  key: keyof BusinessCardData;
  label: string;
  type?: 'text' | 'email';
  maxLength: number;
}[] = [
  {key: 'phone', label: 'Phone Numbers', maxLength: 50},
  {key: 'email', label: 'Email Address', type: 'email', maxLength: 80},
  {key: 'location', label: 'City & Country', maxLength: 60},
  {key: 'website', label: 'Website URL', maxLength: 80},
];

/**
 * Tabbed studio inspector for editing content, layout, dimensions, logo, colors, and exports.
 */
export const CustomizerPanel: React.FC<CustomizerPanelProps> = ({
  config,
  activePalette,
  activeDimension,
  onUpdateConfig,
  onExportFrontSvg,
  onExportBackSvg,
  onExportFrontPng,
  onExportBackPng,
  onDownloadVCard,
  onOpenPrintTab,
  onResetCurrent,
  isExportingPng,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [tab, setTab] = useState<InspectorTab>('content');
  const [logoError, setLogoError] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const pxWidth = Math.round((activeDimension.widthMm / 25.4) * 300);
  const pxHeight = Math.round((activeDimension.heightMm / 25.4) * 300);

  const handleFieldChange = (
    key: keyof BusinessCardData,
    rawValue: string,
    maxLength: number,
  ) => {
    onUpdateConfig((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      data: {
        ...prev.data,
        [key]: sanitizeText(rawValue, maxLength),
      },
    }));
  };

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const validationError = validateImageUpload(file);
    if (validationError) {
      setLogoError(validationError);
      return;
    }

    setLogoError(null);
    try {
      const optimizedDataUrl = await optimizeLogoImageFile(file);
      onUpdateConfig((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        customLogoDataUrl: optimizedDataUrl,
      }));
    } catch (error) {
      setLogoError(
        error instanceof Error ? error.message : 'Unable to process uploaded logo.',
      );
    }
  };

  const handleCustomColorChange = (
    slot: 'primary' | 'secondary' | 'gradientStart' | 'gradientEnd',
    hex: string,
  ) => {
    const base = activePalette;
    const nextPrimary = slot === 'primary' ? hex : base.primary;
    const nextSecondary = slot === 'secondary' ? hex : base.secondary;
    const nextStart = slot === 'gradientStart' ? hex : base.gradientStart;
    const nextEnd = slot === 'gradientEnd' ? hex : base.gradientEnd;

    const custom = buildCustomPalette(
      nextPrimary,
      nextSecondary,
      nextStart,
      nextEnd,
    );

    onUpdateConfig((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      useCustomPalette: true,
      customPalette: custom,
    }));
  };

  return (
    <aside
      aria-label="Card customization controls"
      className="bg-white border border-[#E2E6EA] rounded-2xl p-5 flex flex-col gap-5"
    >
      {/* Inspector Segmented Navigation */}
      <div className="flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Inspector sections"
          className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6] flex-1"
        >
          {(
            [
              {id: 'content', label: 'Content'},
              {id: 'design', label: 'Design'},
              {id: 'export', label: 'Download'},
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`relative px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'text-[#171A1D]'
                    : 'text-[#5A626A] hover:text-[#171A1D]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="inspector-tab-pill"
                    transition={
                      prefersReducedMotion
                        ? {duration: 0}
                        : {type: 'spring', stiffness: 420, damping: 32}
                    }
                    className="absolute inset-0 rounded-md bg-white shadow-xs"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onResetCurrent}
          title="Reset card to defaults"
          className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#5A626A] hover:text-[#171A1D] transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
      {/* TAB 1: CONTENT */}
      {tab === 'content' && (
        <motion.div
          key="tab-content"
          initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
          animate={{opacity: 1, y: 0}}
          exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.16,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="flex flex-col gap-5"
        >
          <div className="flex flex-col gap-3">
            <h3 className="font-display text-xs font-semibold text-[#171A1D]">
              Identity & Brand
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {IDENTITY_FIELDS.map((field) => (
                <label
                  key={field.key}
                  className={`flex flex-col gap-1 ${
                    field.key === 'fullName' || field.key === 'companyTagline'
                      ? 'sm:col-span-2'
                      : ''
                  }`}
                >
                  <span className="text-[11px] font-medium text-[#4D555E]">
                    {field.label}
                  </span>
                  <input
                    type="text"
                    value={config.data[field.key]}
                    maxLength={field.maxLength}
                    onChange={(e) =>
                      handleFieldChange(
                        field.key,
                        e.target.value,
                        field.maxLength,
                      )
                    }
                    className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          <div className="flex flex-col gap-3">
            <h3 className="font-display text-xs font-semibold text-[#171A1D]">
              Contact Channels
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CONTACT_FIELDS.map((field) => (
                <label key={field.key} className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-[#4D555E]">
                    {field.label}
                  </span>
                  <input
                    type={field.type ?? 'text'}
                    value={config.data[field.key]}
                    maxLength={field.maxLength}
                    onChange={(e) =>
                      handleFieldChange(
                        field.key,
                        e.target.value,
                        field.maxLength,
                      )
                    }
                    className="w-full rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none transition-colors"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          {/* Back QR Settings */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#171A1D]">
                Back QR Code
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={config.includeQrOnBack}
                onClick={() =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    includeQrOnBack: !prev.includeQrOnBack,
                  }))
                }
                className={`px-3 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                  config.includeQrOnBack
                    ? 'bg-[#1E2D2A] text-white border-[#1E2D2A]'
                    : 'bg-[#FAFBFD] text-[#5A626A] border-[#DCE0E5]'
                }`}
              >
                {config.includeQrOnBack ? 'Enabled' : 'Hidden'}
              </button>
            </div>

            <AnimatePresence initial={false}>
              {config.includeQrOnBack && (
                <motion.div
                  initial={prefersReducedMotion ? false : {opacity: 0, y: -4}}
                  animate={{opacity: 1, y: 0}}
                  exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
                  transition={{duration: prefersReducedMotion ? 0 : 0.15}}
                  className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]"
                >
                  {(
                    [
                      {id: 'vcard', label: 'vCard Contact'},
                      {id: 'website', label: 'Website URL'},
                    ] as const
                  ).map((mode) => {
                    const active = config.qrMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() =>
                          onUpdateConfig((prev) => ({...prev, qrMode: mode.id}))
                        }
                        className={`relative px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'text-[#171A1D]'
                            : 'text-[#5A626A] hover:text-[#171A1D]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="qr-target-pill"
                            transition={
                              prefersReducedMotion
                                ? {duration: 0}
                                : {type: 'spring', stiffness: 420, damping: 32}
                            }
                            className="absolute inset-0 rounded-md bg-white shadow-xs"
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10">{mode.label}</span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}

      {/* TAB 2: DESIGN */}
      {tab === 'design' && (
        <motion.div
          key="tab-design"
          initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
          animate={{opacity: 1, y: 0}}
          exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.16,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="flex flex-col gap-5"
        >
          {/* Card Dimensions */}
          <div className="flex flex-col gap-2">
            <h3 className="font-display text-xs font-semibold text-[#171A1D]">
              Card Dimensions
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {CARD_DIMENSIONS.map((dim) => {
                const selected = dim.id === config.dimensionId;
                return (
                  <button
                    key={dim.id}
                    type="button"
                    onClick={() =>
                      onUpdateConfig((prev) => ({...prev, dimensionId: dim.id}))
                    }
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#1E2D2A] bg-[#F5F7F6]'
                        : 'border-[#E6E9ED] hover:border-[#C5CCD3]'
                    }`}
                  >
                    <div className="font-mono text-xs font-medium text-[#171A1D] tabular-nums">
                      {dim.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#5A626A] truncate">
                      {dim.region}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          {/* Layout Template */}
          <div className="flex flex-col gap-2">
            <h3 className="font-display text-xs font-semibold text-[#171A1D]">
              Layout Structure
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {CARD_LAYOUTS.map((layout) => {
                const selected = layout.id === config.layoutId;
                return (
                  <button
                    key={layout.id}
                    type="button"
                    onClick={() =>
                      onUpdateConfig((prev) => ({...prev, layoutId: layout.id}))
                    }
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#1E2D2A] bg-[#F5F7F6]'
                        : 'border-[#E6E9ED] hover:border-[#C5CCD3]'
                    }`}
                  >
                    <div className="text-xs font-semibold text-[#171A1D] truncate">
                      {layout.name}
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#5A626A] line-clamp-2 leading-snug">
                      {layout.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          {/* Typography & Emblem / Logo */}
          <div className="flex flex-col gap-3">
            <h3 className="font-display text-xs font-semibold text-[#171A1D]">
              Typography & Brand Mark
            </h3>
            <div className="grid grid-cols-3 gap-1.5">
              {FONT_PAIRINGS.map((pair) => (
                <button
                  key={pair.id}
                  type="button"
                  onClick={() =>
                    onUpdateConfig((prev) => ({...prev, fontPairingId: pair.id}))
                  }
                  className={`px-2 py-2 rounded-lg border text-center transition-colors cursor-pointer ${
                    config.fontPairingId === pair.id
                      ? 'border-[#1E2D2A] bg-[#F5F7F6]'
                      : 'border-[#E6E9ED] hover:border-[#C5CCD3]'
                  }`}
                >
                  <div
                    className="text-xs font-semibold text-[#171A1D] truncate"
                    style={{fontFamily: pair.displayFamily}}
                  >
                    Aa Bb
                  </div>
                  <div className="mt-0.5 text-[10px] text-[#5A626A] truncate">
                    {pair.sampleLabel}
                  </div>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="grid grid-cols-4 gap-1.5 flex-1">
                {EMBLEM_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        emblemId: item.id,
                        customLogoDataUrl: undefined,
                      }))
                    }
                    title={item.label}
                    className={`p-2 rounded-lg border flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                      !config.customLogoDataUrl && config.emblemId === item.id
                        ? 'border-[#1E2D2A] bg-[#F5F7F6]'
                        : 'border-[#E6E9ED] hover:border-[#C5CCD3]'
                    }`}
                  >
                    <BrandMark
                      emblemId={item.id}
                      primaryColor="#1E2D2A"
                      secondaryColor="#5D7D74"
                      size={18}
                    />
                    <span className="text-[10px] text-[#5A626A]">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] text-xs font-medium text-[#171A1D] hover:bg-white transition-colors cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {config.customLogoDataUrl
                    ? 'Replace Custom Logo'
                    : 'Upload Company Logo'}
                </span>
              </button>
              {config.customLogoDataUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      customLogoDataUrl: undefined,
                    }))
                  }
                  aria-label="Remove custom logo"
                  className="p-2 rounded-lg border border-[#DCE0E5] text-[#5A626A] hover:text-[#171A1D] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            {logoError && (
              <p className="text-[11px] text-[#B91C1C]">{logoError}</p>
            )}
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          {/* Color System */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-semibold text-[#171A1D]">
                Color Palette
              </h3>
              <span className="font-mono text-[11px] text-[#5A626A] tabular-nums">
                Contrast {activePalette.contrastRatio}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              {CURATED_PALETTES.map((palette) => {
                const selected =
                  !config.useCustomPalette && config.paletteId === palette.id;
                return (
                  <button
                    key={palette.id}
                    type="button"
                    onClick={() =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        useCustomPalette: false,
                        paletteId: palette.id,
                      }))
                    }
                    className={`w-full text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      selected
                        ? 'border-[#1E2D2A] bg-[#F5F7F6]'
                        : 'border-[#E6E9ED] hover:border-[#C5CCD3]'
                    }`}
                  >
                    <span className="text-xs font-medium text-[#171A1D] truncate">
                      {palette.name}
                    </span>
                    <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-black/10"
                        style={{backgroundColor: palette.gradientStart}}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-black/10"
                        style={{backgroundColor: palette.secondary}}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-black/10"
                        style={{backgroundColor: palette.primary}}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Custom 4-Swatch Fine-Tuning */}
            <div className="pt-1 grid grid-cols-4 gap-2">
              {(
                [
                  {slot: 'primary', label: 'Primary', value: activePalette.primary},
                  {slot: 'secondary', label: 'Accent', value: activePalette.secondary},
                  {slot: 'gradientStart', label: 'Surface 1', value: activePalette.gradientStart},
                  {slot: 'gradientEnd', label: 'Surface 2', value: activePalette.gradientEnd},
                ] as const
              ).map((item) => (
                <label
                  key={item.slot}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <input
                    type="color"
                    value={item.value}
                    onChange={(e) =>
                      handleCustomColorChange(item.slot, e.target.value)
                    }
                    className="w-full h-7 rounded-md border border-[#DCE0E5] bg-white p-0.5 cursor-pointer"
                  />
                  <span className="text-[10px] text-[#5A626A]">{item.label}</span>
                </label>
              ))}
            </div>

            {/* Subtle Surface Gradient & Back Finish */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    subtleGradient: !prev.subtleGradient,
                  }))
                }
                className={`px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  config.subtleGradient
                    ? 'border-[#1E2D2A] bg-[#F5F7F6] text-[#171A1D]'
                    : 'border-[#DCE0E5] text-[#5A626A]'
                }`}
              >
                {config.subtleGradient ? 'Subtle Gradient: On' : 'Flat Paper: On'}
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    backVariant:
                      prev.backVariant === 'inverse' ? 'tonal' : 'inverse',
                  }))
                }
                className="px-2.5 py-2 rounded-lg border border-[#DCE0E5] text-xs font-medium text-[#171A1D] hover:bg-[#FAFBFD] transition-colors cursor-pointer"
              >
                Back: {config.backVariant === 'inverse' ? 'Contrast' : 'Tonal'}
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* TAB 3: EXPORT & PRINT */}
      {tab === 'export' && (
        <motion.div
          key="tab-export"
          initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
          animate={{opacity: 1, y: 0}}
          exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.16,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="flex flex-col gap-4"
        >
          <div className="p-3.5 rounded-xl bg-[#F6F7F8] border border-[#E6E9ED] flex flex-col gap-1">
            <span className="text-xs font-semibold text-[#171A1D]">
              Output Calibration
            </span>
            <span className="font-mono text-[11px] text-[#5A626A] tabular-nums">
              {activeDimension.label} · {pxWidth} × {pxHeight} px @ 300 DPI
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-medium text-[#5A626A]">
              High-Resolution Raster (300 DPI PNG)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isExportingPng}
                onClick={onExportFrontPng}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Front PNG</span>
              </button>
              <button
                type="button"
                disabled={isExportingPng}
                onClick={onExportBackPng}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back PNG</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[11px] font-medium text-[#5A626A]">
              Print-Ready Vector (Exact Millimeters)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportFrontSvg}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Front SVG</span>
              </button>
              <button
                type="button"
                onClick={onExportBackSvg}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back SVG</span>
              </button>
            </div>
          </div>

          <div className="h-px bg-[#ECEFF2]" />

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onDownloadVCard}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download Contact vCard (.vcf)</span>
            </button>

            <button
              type="button"
              onClick={onOpenPrintTab}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Configure & Print Sheet ({activeDimension.label})</span>
            </button>
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </aside>
  );
};
