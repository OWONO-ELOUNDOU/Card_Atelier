import React, {useRef, useState} from 'react';
import {ArrowRight, Check, Palette, SlidersHorizontal, Upload} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {CURATED_PALETTES} from '../data/palettes';
import type {
  BusinessCardData,
  CardDesignConfig,
  CardDimensionSpec,
  ColorPalette,
  UploadedCardAnalysis,
} from '../types/card';
import {analyzeUploadedCardFile} from '../utils/colorTools';
import {sanitizeText, validateImageUpload} from '../utils/sanitization';
import {BusinessCardFront} from './BusinessCardFront';

interface UploadRedesignViewProps {
  config: CardDesignConfig;
  palette: ColorPalette;
  dimension: CardDimensionSpec;
  uploadedAnalysis: UploadedCardAnalysis | null;
  onAnalysisReady: (analysis: UploadedCardAnalysis) => void;
  onApplyPalette: (palette: ColorPalette, useCustom: boolean) => void;
  onUpdateData: (data: BusinessCardData) => void;
  onOpenStudio: () => void;
}

/**
 * Allows users to upload their existing business card photo/scan,
 * extract its legacy palette, apply a softened harmonious redesign palette,
 * transcribe/update details side-by-side, and inspect Before/After with a wipe slider.
 */
export const UploadRedesignView: React.FC<UploadRedesignViewProps> = ({
  config,
  palette,
  dimension,
  uploadedAnalysis,
  onAnalysisReady,
  onApplyPalette,
  onUpdateData,
  onOpenStudio,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [sliderPercent, setSliderPercent] = useState(50);
  const [compareMode, setCompareMode] = useState<'side-by-side' | 'wipe'>(
    'side-by-side',
  );
  const [appliedHint, setAppliedHint] = useState(false);

  const processFile = async (file: File) => {
    const err = validateImageUpload(file);
    if (err) {
      setUploadError(err);
      return;
    }

    setUploadError(null);
    setIsAnalyzing(true);
    try {
      const analysis = await analyzeUploadedCardFile(file);
      onAnalysisReady(analysis);
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : 'Unable to process image.',
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLoadBuiltInReference = async () => {
    setUploadError(null);
    setIsAnalyzing(true);
    try {
      const response = await fetch(
        '/assets/aistudio/IMG_20261209_174005_430_47700102_59ff751d.jpg',
      );
      if (!response.ok) {
        throw new Error('Sample card image unavailable.');
      }
      const blob = await response.blob();
      const file = new File([blob], 'legacy-reference-card.jpg', {
        type: blob.type || 'image/jpeg',
      });
      const analysis = await analyzeUploadedCardFile(file);
      onAnalysisReady(analysis);
    } catch {
      setUploadError('Could not load the sample reference card.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleApplySuggested = () => {
    if (!uploadedAnalysis) return;
    onApplyPalette(uploadedAnalysis.suggestedPalette, true);
    setAppliedHint(true);
    window.setTimeout(() => setAppliedHint(false), 1800);
  };

  const handleFieldEdit = (
    key: keyof BusinessCardData,
    val: string,
    maxLen = 80,
  ) => {
    onUpdateData({
      ...config.data,
      [key]: sanitizeText(val, maxLen),
    });
  };

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#171A1D]">
            Upload & Redesign Existing Card
          </h1>
          <p className="mt-1.5 text-sm text-[#5A626A] max-w-2xl">
            Upload a photo or scan of your current business card to analyze its legacy colors, soften the palette into a harmonious modern system, and rebuild it cleanly.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadBuiltInReference}
          disabled={isAnalyzing}
          className="px-3.5 py-2 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Load Sample Legacy Card
        </button>
      </div>

      {/* Dropzone */}
      <motion.div
        animate={
          prefersReducedMotion ? undefined : {scale: isDragging ? 1.01 : 1}
        }
        transition={{duration: prefersReducedMotion ? 0 : 0.16}}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
          isDragging
            ? 'border-[#1E2D2A] bg-[#EEF2EF]'
            : 'border-[#CFD5DC] bg-white hover:border-[#9AA4AE]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void processFile(file);
          }}
          className="hidden"
        />
        <div className="flex flex-col items-center gap-3 max-w-md mx-auto">
          <div className="w-11 h-11 rounded-xl bg-[#F4F6F7] border border-[#E2E6EA] flex items-center justify-center text-[#1E2D2A]">
            <Upload className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-sm font-semibold text-[#171A1D]">
              {isAnalyzing
                ? 'Analyzing card colors...'
                : 'Drop your current business card image here'}
            </p>
            <p className="mt-1 text-xs text-[#5A626A]">
              PNG, JPG, or WebP up to 5 MB · Processed locally in your browser
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-1 px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer"
          >
            Choose Card Image
          </button>
          {uploadError && (
            <p className="text-xs text-[#B91C1C] font-medium">{uploadError}</p>
          )}
        </div>
      </motion.div>

      {/* Active Redesign Workbench */}
      <AnimatePresence>
      {uploadedAnalysis && (
        <motion.div
          initial={prefersReducedMotion ? false : {opacity: 0, y: 12}}
          animate={{opacity: 1, y: 0}}
          exit={prefersReducedMotion ? undefined : {opacity: 0, y: -6}}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.24,
            ease: [0.16, 1, 0.3, 1],
          }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
        >
          {/* Left: Comparison Canvas & Palette Analysis */}
          <div className="lg:col-span-7 flex flex-col gap-5 bg-white border border-[#E2E6EA] rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#5A626A]">
                <span className="font-semibold text-[#171A1D]">
                  {uploadedAnalysis.fileName}
                </span>
                <span className="mx-2" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {uploadedAnalysis.width} × {uploadedAnalysis.height} px
                </span>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]">
                {(
                  [
                    {id: 'side-by-side', label: 'Side-by-Side'},
                    {id: 'wipe', label: 'Wipe Slider'},
                  ] as const
                ).map((mode) => {
                  const active = compareMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setCompareMode(mode.id)}
                      className={`relative px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'text-[#171A1D]'
                          : 'text-[#5A626A] hover:text-[#171A1D]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="compare-mode-pill"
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
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
            {compareMode === 'side-by-side' ? (
              <motion.div
                key="compare-side-by-side"
                initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
                animate={{opacity: 1, y: 0}}
                exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.16,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center"
              >
                <div className="flex flex-col gap-2">
                  <div
                    className="rounded-xl overflow-hidden border border-[#DDE1E6] bg-[#F4F6F7]"
                    style={{
                      aspectRatio: `${dimension.widthMm} / ${dimension.heightMm}`,
                    }}
                  >
                    <img
                      src={uploadedAnalysis.imageDataUrl}
                      alt="Uploaded original business card"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="text-xs text-[#5A626A]">
                    Uploaded Original
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="rounded-xl overflow-hidden border border-black/8 shadow-sm">
                    <BusinessCardFront
                      config={config}
                      palette={palette}
                      dimension={dimension}
                    />
                  </div>
                  <span className="text-xs font-medium text-[#171A1D]">
                    Redesigned Output
                  </span>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="compare-wipe"
                initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
                animate={{opacity: 1, y: 0}}
                exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.16,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="flex flex-col gap-3"
              >
                <div
                  className="relative w-full rounded-xl overflow-hidden border border-[#DDE1E6] select-none"
                  style={{
                    aspectRatio: `${dimension.widthMm} / ${dimension.heightMm}`,
                  }}
                >
                  <BusinessCardFront
                    config={config}
                    palette={palette}
                    dimension={dimension}
                    className="w-full h-full"
                  />
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{clipPath: `inset(0 ${100 - sliderPercent}% 0 0)`}}
                  >
                    <img
                      src={uploadedAnalysis.imageDataUrl}
                      alt="Uploaded original card overlay"
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-white shadow"
                    style={{left: `${sliderPercent}%`}}
                  />
                </div>
                <label className="flex items-center gap-3 text-xs text-[#5A626A]">
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Before / After Reveal</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={sliderPercent}
                    onChange={(e) => setSliderPercent(Number(e.target.value))}
                    className="flex-1 accent-[#1E2D2A] cursor-pointer"
                  />
                </label>
              </motion.div>
            )}
            </AnimatePresence>

            <div className="h-px bg-[#ECEFF2]" />

            {/* Extracted Colors vs Harmonious Redesign */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-[#171A1D]">
                  Detected Legacy Colors
                </span>
                <div className="flex items-center gap-2">
                  {uploadedAnalysis.extractedHexes.map((hex) => (
                    <div key={hex} className="flex flex-col items-center gap-1">
                      <span
                        className="w-8 h-8 rounded-lg border border-black/10"
                        style={{backgroundColor: hex}}
                      />
                      <span className="font-mono text-[10px] text-[#5A626A] tabular-nums">
                        {hex}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-[#171A1D]">
                  Softened Harmonious Palette
                </span>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    {[
                      uploadedAnalysis.suggestedPalette.gradientStart,
                      uploadedAnalysis.suggestedPalette.secondary,
                      uploadedAnalysis.suggestedPalette.primary,
                    ].map((hex) => (
                      <span
                        key={hex}
                        className="w-7 h-7 rounded-lg border border-black/10"
                        style={{backgroundColor: hex}}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleApplySuggested}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {appliedHint ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Applied</span>
                      </>
                    ) : (
                      <>
                        <Palette className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Apply Soft Palette</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Curated Alternatives */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-[#5A626A] mr-1">
                Or switch to a curated palette:
              </span>
              {CURATED_PALETTES.map((curated) => (
                <button
                  key={curated.id}
                  type="button"
                  onClick={() => onApplyPalette(curated, false)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#DCE0E5] text-xs text-[#171A1D] hover:bg-[#F5F7F8] cursor-pointer"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-xs"
                    style={{backgroundColor: curated.primary}}
                  />
                  <span>{curated.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Side-by-side Transcription Form */}
          <div className="lg:col-span-5 bg-white border border-[#E2E6EA] rounded-2xl p-6 flex flex-col gap-4">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#171A1D]">
                Update Details from Reference
              </h3>
              <p className="mt-1 text-xs text-[#5A626A]">
                Replace legacy company branding or update contact information while viewing your uploaded card on the left.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="sm:col-span-2 flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#4D555E]">
                  Full Name
                </span>
                <input
                  type="text"
                  value={config.data.fullName}
                  onChange={(e) => handleFieldEdit('fullName', e.target.value, 60)}
                  className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#4D555E]">
                  Primary Role
                </span>
                <input
                  type="text"
                  value={config.data.primaryRole}
                  onChange={(e) =>
                    handleFieldEdit('primaryRole', e.target.value, 60)
                  }
                  className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#4D555E]">
                  Secondary Role
                </span>
                <input
                  type="text"
                  value={config.data.secondaryRole}
                  onChange={(e) =>
                    handleFieldEdit('secondaryRole', e.target.value, 60)
                  }
                  className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#4D555E]">
                  New Company Name
                </span>
                <input
                  type="text"
                  value={config.data.companyName}
                  onChange={(e) =>
                    handleFieldEdit('companyName', e.target.value, 50)
                  }
                  className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#4D555E]">
                  Company Tagline
                </span>
                <input
                  type="text"
                  value={config.data.companyTagline}
                  onChange={(e) =>
                    handleFieldEdit('companyTagline', e.target.value, 70)
                  }
                  className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#4D555E]">
                  Phone Numbers
                </span>
                <input
                  type="text"
                  value={config.data.phone}
                  onChange={(e) => handleFieldEdit('phone', e.target.value, 50)}
                  className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#4D555E]">
                  Email Address
                </span>
                <input
                  type="email"
                  value={config.data.email}
                  onChange={(e) => handleFieldEdit('email', e.target.value, 80)}
                  className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#4D555E]">
                  Location
                </span>
                <input
                  type="text"
                  value={config.data.location}
                  onChange={(e) =>
                    handleFieldEdit('location', e.target.value, 60)
                  }
                  className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-[#4D555E]">
                  Website
                </span>
                <input
                  type="text"
                  value={config.data.website}
                  onChange={(e) =>
                    handleFieldEdit('website', e.target.value, 80)
                  }
                  className="rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] px-3 py-2 text-xs text-[#171A1D] focus:border-[#1E2D2A] focus:bg-white focus:outline-none"
                />
              </label>
            </div>

            <button
              type="button"
              onClick={onOpenStudio}
              className="mt-2 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer"
            >
              <span>Open in Full Design Studio</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </section>
  );
};
