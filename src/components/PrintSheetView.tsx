import React, {useState} from 'react';
import {Cloud, Download, FileDown, Printer} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {CARD_DIMENSIONS} from '../data/palettes';
import {useLanguage} from '../i18n/LanguageContext';
import type {
  CardDesignConfig,
  CardDimensionSpec,
  CardSide,
  ColorPalette,
  PrintSheetMode,
} from '../types/card';
import {BusinessCardBack} from './BusinessCardBack';
import {BusinessCardFront} from './BusinessCardFront';

interface PrintSheetViewProps {
  config: CardDesignConfig;
  palette: ColorPalette;
  dimension: CardDimensionSpec;
  printMode: PrintSheetMode;
  onPrintModeChange: (mode: PrintSheetMode) => void;
  showCropMarks: boolean;
  onToggleCropMarks: () => void;
  onSelectDimension: (dimensionId: string) => void;
  onExportFrontSvg: () => void;
  onExportBackSvg: () => void;
  onExportFrontPng: () => void;
  onExportBackPng: () => void;
  onExportPdfSingle?: () => void;
  onExportPdfMultiUp?: () => void;
  isExportingPdf?: boolean;
  onOpenCloudSave: () => void;
  onPrint: () => void;
}

/**
 * Interactive Print & Dimension calibration view matching the physical millimeter print sheet.
 */
export const PrintSheetView: React.FC<PrintSheetViewProps> = ({
  config,
  palette,
  dimension,
  printMode,
  onPrintModeChange,
  showCropMarks,
  onToggleCropMarks,
  onSelectDimension,
  onExportFrontSvg,
  onExportBackSvg,
  onExportFrontPng,
  onExportBackPng,
  onExportPdfSingle,
  onExportPdfMultiUp,
  isExportingPdf = false,
  onOpenCloudSave,
  onPrint,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const {t} = useLanguage();
  const [multiUpSide, setMultiUpSide] = useState<CardSide>('front');
  const pxW = Math.round((dimension.widthMm / 25.4) * 300);
  const pxH = Math.round((dimension.heightMm / 25.4) * 300);
  const multiUpCount = dimension.id === 'square-modern' ? 6 : 8;

  return (
    <section className="flex flex-col gap-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#171A1D]">
            {t.printTitle}
          </h1>
          <p className="mt-1.5 text-sm text-[#5A626A] max-w-2xl">
            {t.printSubtitle(dimension.label)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCloudSave}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Cloud className="w-4 h-4" aria-hidden="true" />
            <span>{t.printSaveCloud}</span>
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>{t.printSheetBtn(dimension.label)}</span>
          </button>
        </div>
      </div>

      {/* Print Controls Bar */}
      <div className="bg-white border border-[#E2E6EA] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]">
            {(
              [
                {id: 'pair', label: t.printModePair},
                {id: 'multi-up', label: t.printModeMultiUp(multiUpCount)},
              ] as const
            ).map((mode) => {
              const active = printMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onPrintModeChange(mode.id)}
                  className={`relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'text-[#171A1D]'
                      : 'text-[#5A626A] hover:text-[#171A1D]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="print-mode-pill"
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

          <button
            type="button"
            onClick={onToggleCropMarks}
            aria-pressed={showCropMarks}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              showCropMarks
                ? 'border-[#1E2D2A] bg-[#F5F7F6] text-[#171A1D]'
                : 'border-[#DCE0E5] text-[#5A626A]'
            }`}
          >
            {showCropMarks ? t.printCropMarksOn : t.printCropMarksOff}
          </button>
        </div>

        {/* Quick Dimension Switcher */}
        <div className="flex flex-wrap items-center gap-1.5">
          {CARD_DIMENSIONS.map((dim) => (
            <button
              key={dim.id}
              type="button"
              onClick={() => onSelectDimension(dim.id)}
              className={`px-2.5 py-1.5 rounded-lg border font-mono text-[11px] tabular-nums transition-colors cursor-pointer ${
                dim.id === dimension.id
                  ? 'border-[#1E2D2A] bg-[#1E2D2A] text-white'
                  : 'border-[#DCE0E5] bg-white text-[#5A626A] hover:text-[#171A1D]'
              }`}
            >
              {dim.label}
            </button>
          ))}
        </div>
      </div>

      {/* Print Sheet Visual Preview + Export Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 bg-[#EAECEF] border border-[#E0E4E8] rounded-2xl p-6 sm:p-8 flex flex-col items-center gap-6">
          <div className="w-full max-w-[660px] bg-white border border-[#D4D8DD] shadow-sm p-6 sm:p-10 flex flex-col items-center gap-6">
            <div className="w-full flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#6B747D] tabular-nums">
              <span>
                {printMode === 'pair'
                  ? t.printPagePair
                  : multiUpSide === 'front'
                    ? t.printPageMultiUpFront(multiUpCount)
                    : t.printPageMultiUpBack(multiUpCount)}
              </span>
              <div className="flex items-center gap-3">
                {printMode === 'multi-up' && (
                  <div
                    role="group"
                    aria-label={t.printMultiUpAria}
                    className="inline-flex items-center gap-1 p-0.5 rounded-md bg-[#EAECEF] border border-[#DDE1E6] font-sans"
                  >
                    {(['front', 'back'] as const).map((side) => {
                      const active = multiUpSide === side;
                      return (
                        <button
                          key={side}
                          type="button"
                          onClick={() => setMultiUpSide(side)}
                          aria-pressed={active}
                          className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-white text-[#171A1D] shadow-xs'
                              : 'text-[#5A626A] hover:text-[#171A1D]'
                          }`}
                        >
                          {side === 'front'
                            ? t.printMultiUpFrontsBtn
                            : t.printMultiUpBacksBtn}
                        </button>
                      );
                    })}
                  </div>
                )}
                <span>{t.printTrimLabel(dimension.label)}</span>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
            {printMode === 'pair' ? (
              <motion.div
                key="print-pair"
                initial={prefersReducedMotion ? false : {opacity: 0, y: 8}}
                animate={{opacity: 1, y: 0}}
                exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.18,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="flex flex-col items-center gap-8 w-full py-4"
              >
                <div
                  className={`w-full ${
                    dimension.id === 'square-modern'
                      ? 'max-w-[260px]'
                      : 'max-w-[340px]'
                  } ${
                    showCropMarks
                      ? 'border border-dashed border-[#9CA3AF] p-1'
                      : ''
                  }`}
                >
                  <BusinessCardFront
                    config={config}
                    palette={palette}
                    dimension={dimension}
                  />
                </div>
                <div
                  className={`w-full ${
                    dimension.id === 'square-modern'
                      ? 'max-w-[260px]'
                      : 'max-w-[340px]'
                  } ${
                    showCropMarks
                      ? 'border border-dashed border-[#9CA3AF] p-1'
                      : ''
                  }`}
                >
                  <BusinessCardBack
                    config={config}
                    palette={palette}
                    dimension={dimension}
                  />
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={`print-multi-up-${multiUpSide}`}
                initial={prefersReducedMotion ? false : {opacity: 0, y: 8}}
                animate={{opacity: 1, y: 0}}
                exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.18,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="w-full grid grid-cols-2 gap-3"
              >
                {Array.from({length: multiUpCount}).map((_, index) => (
                  <div
                    key={`${multiUpSide}-${index}`}
                    className={
                      showCropMarks
                        ? 'border border-dashed border-[#9CA3AF] p-0.5'
                        : 'border border-black/10'
                    }
                  >
                    {multiUpSide === 'front' ? (
                      <BusinessCardFront
                        config={config}
                        palette={palette}
                        dimension={dimension}
                      />
                    ) : (
                      <BusinessCardBack
                        config={config}
                        palette={palette}
                        dimension={dimension}
                      />
                    )}
                  </div>
                ))}
              </motion.div>
            )}
            </AnimatePresence>
          </div>
        </div>

        {/* Spec & Download Column */}
        <div className="lg:col-span-4 bg-white border border-[#E2E6EA] rounded-2xl p-6 flex flex-col gap-5">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#171A1D]">
              {t.printSpecsTitle}
            </h3>
            <p className="mt-1 text-xs text-[#5A626A]">{dimension.description}</p>
          </div>

          <dl className="grid grid-cols-2 gap-y-3 text-xs border-y border-[#ECEFF2] py-4">
            <dt className="text-[#5A626A]">{t.printSpecStandard}</dt>
            <dd className="text-right font-medium text-[#171A1D]">
              {dimension.region}
            </dd>
            <dt className="text-[#5A626A]">{t.printSpecTrimSize}</dt>
            <dd className="text-right font-mono tabular-nums text-[#171A1D]">
              {dimension.label}
            </dd>
            <dt className="text-[#5A626A]">{t.printSpecBleed}</dt>
            <dd className="text-right font-mono tabular-nums text-[#171A1D]">
              {dimension.bleedMm} mm
            </dd>
            <dt className="text-[#5A626A]">{t.printSpecDpi}</dt>
            <dd className="text-right font-mono tabular-nums text-[#171A1D]">
              {pxW} × {pxH} px
            </dd>
          </dl>

          <div className="flex flex-col gap-2">
            {onExportPdfSingle && (
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={onExportPdfSingle}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isExportingPdf
                    ? t.printExportingPdf
                    : t.printDownloadPdfSingle}
                </span>
              </button>
            )}
            {onExportPdfMultiUp && (
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={onExportPdfMultiUp}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#1E2D2A] bg-[#F4F7F6] text-xs font-semibold text-[#1E2D2A] hover:bg-[#E7EFEC] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isExportingPdf
                    ? t.printExportingPdf
                    : t.printDownloadPdfMultiUp(multiUpCount)}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onExportFrontPng}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.printDownloadFrontPng}</span>
            </button>
            <button
              type="button"
              onClick={onExportBackPng}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.printDownloadBackPng}</span>
            </button>
            <button
              type="button"
              onClick={onExportFrontSvg}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.printDownloadFrontSvg}</span>
            </button>
            <button
              type="button"
              onClick={onExportBackSvg}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.printDownloadBackSvg}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
