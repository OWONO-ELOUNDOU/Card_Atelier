import React, {useState} from 'react';
import {BookOpen, Download, ExternalLink, RotateCw, Ruler, Sparkles, Sun} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {DEFAULT_NFC_CONFIG} from '../data/palettes';
import {useLanguage} from '../i18n/LanguageContext';
import type {
  CardDesignConfig,
  CardDimensionSpec,
  CardSide,
  ColorPalette,
  StageViewMode,
} from '../types/card';
import {sanitizeFilename, sanitizeWebsiteUrl} from '../utils/sanitization';
import {downloadTextFile, getNfcTapPayload} from '../utils/vcard';
import {BusinessCardBack} from './BusinessCardBack';
import {BusinessCardFront} from './BusinessCardFront';
import {CardSheenOverlay, type CardFinishPreview} from './CardSheenOverlay';
import {NfcWaveIcon, ShortcutKindIcon} from './NfcIcons';

interface InteractiveCardStageProps {
  config: CardDesignConfig;
  palette: ColorPalette;
  dimension: CardDimensionSpec;
  activeSide: CardSide;
  onSideChange: (side: CardSide) => void;
  viewMode: StageViewMode;
  onViewModeChange: (mode: StageViewMode) => void;
  showGuides: boolean;
  onToggleGuides: () => void;
  onOpenNfcGuide?: () => void;
}

/**
 * Interactive 3D and side-by-side preview stage honoring the selected card dimensions.
 */
export const InteractiveCardStage: React.FC<InteractiveCardStageProps> = ({
  config,
  palette,
  dimension,
  activeSide,
  onSideChange,
  viewMode,
  onViewModeChange,
  showGuides,
  onToggleGuides,
  onOpenNfcGuide,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const {t} = useLanguage();
  const [tilt, setTilt] = useState({rotateX: 0, rotateY: 0});
  const [finish, setFinish] = useState<CardFinishPreview>('none');
  const [flipPointer, setFlipPointer] = useState({x: 34, y: 28});
  const [frontPointer, setFrontPointer] = useState({x: 34, y: 28});
  const [backPointer, setBackPointer] = useState({x: 66, y: 32});

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || viewMode !== 'flip') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const normX = (event.clientX - rect.left) / rect.width;
    const normY = (event.clientY - rect.top) / rect.height;
    const xRatio = normX - 0.5;
    const yRatio = normY - 0.5;
    setTilt({
      rotateX: Number((-yRatio * 6).toFixed(2)),
      rotateY: Number((xRatio * 7).toFixed(2)),
    });
    // Mirror X coordinate when viewing the flipped back face so light tracks the cursor naturally
    const effectiveX = activeSide === 'back' ? (1 - normX) * 100 : normX * 100;
    setFlipPointer({
      x: Number(effectiveX.toFixed(1)),
      y: Number((normY * 100).toFixed(1)),
    });
  };

  const resetTilt = () => {
    setTilt({rotateX: 0, rotateY: 0});
    setFlipPointer({x: 34, y: 28});
  };

  const handleSideCardMove = (
    side: CardSide,
    event: React.MouseEvent<HTMLDivElement>,
  ) => {
    if (prefersReducedMotion || finish === 'none') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Number((((event.clientX - rect.left) / rect.width) * 100).toFixed(1));
    const y = Number((((event.clientY - rect.top) / rect.height) * 100).toFixed(1));
    if (side === 'front') {
      setFrontPointer({x, y});
    } else {
      setBackPointer({x, y});
    }
  };

  const isFrontDark = Boolean(palette.isDarkFront);
  const isBackDark =
    config.backVariant === 'inverse' ? !palette.isDarkFront : Boolean(palette.isDarkFront);

  const handleFlip = () => {
    onSideChange(activeSide === 'front' ? 'back' : 'front');
  };

  const isSquare = dimension.id === 'square-modern';
  const activeNfc = config.nfcConfig ?? DEFAULT_NFC_CONFIG;
  const validShortcuts = (config.linkShortcuts ?? [])
    .map((s) => ({...s, safeUrl: sanitizeWebsiteUrl(s.url)}))
    .filter((s) => s.label.trim().length > 0 && Boolean(s.safeUrl));
  const tapPayload = getNfcTapPayload({
    ...config,
    nfcConfig: activeNfc,
    linkShortcuts: config.linkShortcuts ?? [],
  });
  const [tapPreviewVisible, setTapPreviewVisible] = useState(false);

  const handleSimulateNfcTap = () => {
    if (tapPayload.targetUrl) {
      setTapPreviewVisible((prev) => !prev);
      return;
    }
    const slug = sanitizeFilename(config.data.fullName);
    downloadTextFile(tapPayload.payload, `${slug}.vcf`, 'text/vcard;charset=utf-8');
    setTapPreviewVisible(true);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Stage Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label={t.stagePreviewModeAria}
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]"
        >
          {(
            [
              {id: 'flip', label: t.stageFlipMode},
              {id: 'side-by-side', label: t.stageSideBySideMode},
            ] as const
          ).map((mode) => {
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onViewModeChange(mode.id)}
                className={`relative px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-[#171A1D]' : 'text-[#5A626A] hover:text-[#171A1D]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="stage-mode-pill"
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

        <div className="flex flex-wrap items-center gap-2">
          {/* Simulated Surface Finish Toggle (Matte / Metallic Foil / Holographic Sheen) */}
          <div
            role="group"
            aria-label={t.stageFinishAria}
            className="inline-flex items-center gap-0.5 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]"
          >
            {(
              [
                {id: 'none', label: t.stageFinishMatte},
                {id: 'foil', label: t.stageFinishFoil},
                {id: 'holographic', label: t.stageFinishHolo},
              ] as const
            ).map((option) => {
              const active = finish === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFinish(option.id)}
                  className={`relative inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#171A1D]' : 'text-[#5A626A] hover:text-[#171A1D]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="stage-finish-pill"
                      transition={
                        prefersReducedMotion
                          ? {duration: 0}
                          : {type: 'spring', stiffness: 420, damping: 32}
                      }
                      className="absolute inset-0 rounded-md bg-white shadow-xs"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1">
                    {option.id === 'foil' && (
                      <Sun className="w-3 h-3" aria-hidden="true" />
                    )}
                    {option.id === 'holographic' && (
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span>{option.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onToggleGuides}
            aria-pressed={showGuides}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              showGuides
                ? 'bg-[#1E2D2A] text-white border-[#1E2D2A]'
                : 'bg-white text-[#3D444B] border-[#DDE1E6] hover:border-[#B9C1CA]'
            }`}
          >
            <Ruler className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.stageSafeMargins}</span>
          </button>

          {viewMode === 'flip' && (
            <button
              type="button"
              onClick={handleFlip}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-white text-[#171A1D] border border-[#DDE1E6] hover:border-[#9CA5AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{activeSide === 'front' ? t.stageShowBack : t.stageShowFront}</span>
            </button>
          )}
        </div>
      </div>

      {/* Stage Surface */}
      <div className="rounded-2xl bg-[#EAECEF] border border-[#E0E4E8] p-6 sm:p-10 flex items-center justify-center overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          {viewMode === 'flip' ? (
            <motion.div
              key="flip-stage"
              initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
              animate={{opacity: 1, y: 0}}
              exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.18,
                ease: [0.16, 1, 0.3, 1],
              }}
              className={`w-full flex flex-col items-center gap-4 ${
                isSquare ? 'max-w-[380px]' : 'max-w-[540px]'
              }`}
            >
              <div
                className="w-full card-perspective cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E2D2A] rounded-xl"
                onMouseMove={handleMouseMove}
                onMouseLeave={resetTilt}
                onClick={handleFlip}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleFlip();
                  }
                }}
                role="button"
                tabIndex={0}
                aria-label={t.stageCardAria(activeSide)}
              >
                <motion.div
                  className="relative w-full card-preserve-3d"
                  style={{
                    aspectRatio: `${dimension.widthMm} / ${dimension.heightMm}`,
                  }}
                  animate={{
                    rotateY: (activeSide === 'back' ? 180 : 0) + tilt.rotateY,
                    rotateX: tilt.rotateX,
                  }}
                  transition={
                    prefersReducedMotion
                      ? {duration: 0}
                      : {type: 'spring', stiffness: 220, damping: 24, mass: 0.9}
                  }
                >
                  <div className="absolute inset-0 card-backface-hidden rounded-xl overflow-hidden shadow-[0_20px_48px_-14px_rgba(18,24,28,0.18)] border border-black/8">
                    <BusinessCardFront
                      config={config}
                      palette={palette}
                      dimension={dimension}
                      showGuides={showGuides}
                    />
                    <CardSheenOverlay
                      finish={finish}
                      pointerX={flipPointer.x}
                      pointerY={flipPointer.y}
                      isDarkSurface={isFrontDark}
                    />
                  </div>

                  <div className="absolute inset-0 card-backface-hidden card-rotate-y-180 rounded-xl overflow-hidden shadow-[0_20px_48px_-14px_rgba(18,24,28,0.18)] border border-black/8">
                    <BusinessCardBack
                      config={config}
                      palette={palette}
                      dimension={dimension}
                      showGuides={showGuides}
                    />
                    <CardSheenOverlay
                      finish={finish}
                      pointerX={flipPointer.x}
                      pointerY={flipPointer.y}
                      isDarkSurface={isBackDark}
                    />
                  </div>
                </motion.div>
              </div>

              <div className="flex items-center gap-3 text-xs text-[#5A626A]">
                <button
                  type="button"
                  onClick={() => onSideChange('front')}
                  className={`font-medium transition-colors cursor-pointer ${
                    activeSide === 'front'
                      ? 'text-[#171A1D] underline underline-offset-4'
                      : 'hover:text-[#171A1D]'
                  }`}
                >
                  {t.stageFrontFace}
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onSideChange('back')}
                  className={`font-medium transition-colors cursor-pointer ${
                    activeSide === 'back'
                      ? 'text-[#171A1D] underline underline-offset-4'
                      : 'hover:text-[#171A1D]'
                  }`}
                >
                  {t.stageBackFace}
                </button>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[11px] text-[#5A626A]">
                  {dimension.label}
                </span>
              </div>
              {finish !== 'none' && (
                <p className="text-[11px] text-[#5A626A] text-center">
                  {t.stageFinishPreviewNote}
                </p>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="side-by-side-stage"
              initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
              animate={{opacity: 1, y: 0}}
              exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.18,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="w-full grid grid-cols-1 xl:grid-cols-2 gap-6 items-center"
            >
              <motion.div
                initial={prefersReducedMotion ? false : {opacity: 0, y: 8}}
                animate={{opacity: 1, y: 0}}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.2,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="flex flex-col gap-2.5"
              >
                <div
                  className="relative rounded-xl overflow-hidden shadow-[0_16px_38px_-12px_rgba(18,24,28,0.16)] border border-black/8"
                  onMouseMove={(e) => handleSideCardMove('front', e)}
                  onMouseLeave={() => setFrontPointer({x: 34, y: 28})}
                >
                  <BusinessCardFront
                    config={config}
                    palette={palette}
                    dimension={dimension}
                    showGuides={showGuides}
                  />
                  <CardSheenOverlay
                    finish={finish}
                    pointerX={frontPointer.x}
                    pointerY={frontPointer.y}
                    isDarkSurface={isFrontDark}
                  />
                </div>
                <span className="text-xs font-medium text-[#5A626A]">
                  {t.stageFrontLabel(dimension.label)}
                </span>
              </motion.div>

              <motion.div
                initial={prefersReducedMotion ? false : {opacity: 0, y: 8}}
                animate={{opacity: 1, y: 0}}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.2,
                  delay: prefersReducedMotion ? 0 : 0.05,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="flex flex-col gap-2.5"
              >
                <div
                  className="relative rounded-xl overflow-hidden shadow-[0_16px_38px_-12px_rgba(18,24,28,0.16)] border border-black/8"
                  onMouseMove={(e) => handleSideCardMove('back', e)}
                  onMouseLeave={() => setBackPointer({x: 66, y: 32})}
                >
                  <BusinessCardBack
                    config={config}
                    palette={palette}
                    dimension={dimension}
                    showGuides={showGuides}
                  />
                  <CardSheenOverlay
                    finish={finish}
                    pointerX={backPointer.x}
                    pointerY={backPointer.y}
                    isDarkSurface={isBackDark}
                  />
                </div>
                <span className="text-xs font-medium text-[#5A626A]">
                  {t.stageBackLabel(config.includeQrOnBack)}
                </span>
              </motion.div>
              {finish !== 'none' && (
                <p className="xl:col-span-2 text-[11px] text-[#5A626A] text-center">
                  {t.stageFinishPreviewNote}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Digital NFC Tap & Link Shortcuts Preview Strip */}
      {(activeNfc.enabled || validShortcuts.length > 0) && (
        <div className="rounded-2xl border border-[#E2E6EA] bg-white px-4 py-3.5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg border border-[#DCE0E5] bg-[#F6F7F8] flex items-center justify-center text-[#1E2D2A] shrink-0">
                <NfcWaveIcon color="#1E2D2A" size={16} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#171A1D] truncate">
                  {activeNfc.enabled
                    ? activeNfc.tapInstruction || t.stageNfcDefaultTitle
                    : t.stageLinkShortcutsTitle}
                </div>
                <div className="text-[11px] text-[#5A626A] truncate">
                  {activeNfc.enabled
                    ? t.stageTapOpens(tapPayload.actionLabel)
                    : t.stageActiveShortcuts(validShortcuts.length)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onOpenNfcGuide && (
                <button
                  type="button"
                  onClick={onOpenNfcGuide}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1E2D2A] bg-[#F4F7F6] text-xs font-semibold text-[#1E2D2A] hover:bg-[#E7EFEC] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.stageWriteNfcGuide}</span>
                </button>
              )}

              {activeNfc.enabled && (
                <button
                  type="button"
                  onClick={handleSimulateNfcTap}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE0E5] bg-[#FAFBFD] text-xs font-medium text-[#171A1D] hover:bg-[#F1F3F5] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {tapPayload.targetUrl ? (
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {tapPayload.targetUrl ? t.stagePreviewNfcTap : t.stageTestVCardTap}
                  </span>
                </button>
              )}
            </div>
          </div>

          {tapPreviewVisible && (
            <div className="rounded-xl border border-[#E6E9ED] bg-[#FAFBFD] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#4D555E]">
                {tapPayload.targetUrl
                  ? t.stageNfcLaunches(tapPayload.actionLabel)
                  : t.stageVCardDownloaded}
              </span>
              {tapPayload.targetUrl && (
                <a
                  href={tapPayload.targetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#1E2D2A] hover:underline break-all"
                >
                  <span>{tapPayload.targetUrl}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                </a>
              )}
            </div>
          )}

          {validShortcuts.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#ECEFF2]">
              {validShortcuts.map((shortcut) => (
                <a
                  key={shortcut.id}
                  href={shortcut.safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] transition-colors whitespace-nowrap"
                >
                  <ShortcutKindIcon
                    kind={shortcut.kind}
                    className="w-3.5 h-3.5 text-[#1E2D2A]"
                  />
                  <span>{shortcut.label}</span>
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
