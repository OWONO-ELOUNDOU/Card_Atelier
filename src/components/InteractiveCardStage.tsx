import React, {useState} from 'react';
import {RotateCw, Ruler} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import type {
  BusinessCardData,
  CardBackVariant,
  CardSide,
  ColorPalette,
  QrPayloadMode,
  StageViewMode,
} from '../types/card';
import {BusinessCardBack} from './BusinessCardBack';
import {BusinessCardFront} from './BusinessCardFront';

interface InteractiveCardStageProps {
  data: BusinessCardData;
  palette: ColorPalette;
  backVariant: CardBackVariant;
  qrMode: QrPayloadMode;
  activeSide: CardSide;
  onSideChange: (side: CardSide) => void;
  viewMode: StageViewMode;
  onViewModeChange: (mode: StageViewMode) => void;
  showGuides: boolean;
  onToggleGuides: () => void;
}

/**
 * Interactive 3D and side-by-side preview stage for the front and back
 * of the redesigned minimalist business card.
 */
export const InteractiveCardStage: React.FC<InteractiveCardStageProps> = ({
  data,
  palette,
  backVariant,
  qrMode,
  activeSide,
  onSideChange,
  viewMode,
  onViewModeChange,
  showGuides,
  onToggleGuides,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [tilt, setTilt] = useState({rotateX: 0, rotateY: 0});

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || viewMode !== 'flip') return;
    const rect = event.currentTarget.getBoundingClientRect();
    const xRatio = (event.clientX - rect.left) / rect.width - 0.5;
    const yRatio = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: Number((-yRatio * 6).toFixed(2)),
      rotateY: Number((xRatio * 7).toFixed(2)),
    });
  };

  const resetTilt = () => setTilt({rotateX: 0, rotateY: 0});

  const handleFlip = () => {
    onSideChange(activeSide === 'front' ? 'back' : 'front');
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Stage Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* View Mode Segmented Control */}
        <div
          role="group"
          aria-label="Card preview layout"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EAECEF] border border-[#DDE1E6]"
        >
          <button
            type="button"
            onClick={() => onViewModeChange('flip')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'flip'
                ? 'bg-white text-[#171A1D] shadow-xs'
                : 'text-[#5A626A] hover:text-[#171A1D]'
            }`}
          >
            Interactive Flip
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange('side-by-side')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'side-by-side'
                ? 'bg-white text-[#171A1D] shadow-xs'
                : 'text-[#5A626A] hover:text-[#171A1D]'
            }`}
          >
            Front & Back
          </button>
        </div>

        {/* Stage Action Controls */}
        <div className="flex items-center gap-2">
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
            <span>Safe Margins</span>
          </button>

          {viewMode === 'flip' && (
            <button
              type="button"
              onClick={handleFlip}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-white text-[#171A1D] border border-[#DDE1E6] hover:border-[#9CA5AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{activeSide === 'front' ? 'Show Back' : 'Show Front'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Card Display Canvas */}
      <div className="rounded-2xl bg-[#EAECEF] border border-[#E0E4E8] p-6 sm:p-10 lg:p-12 flex items-center justify-center">
        {viewMode === 'flip' ? (
          <div className="w-full max-w-[540px] flex flex-col items-center gap-4">
            <div
              className="w-full card-perspective cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2F4F48] rounded-xl"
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
              aria-label={`Business card ${activeSide} view. Activate to flip to ${activeSide === 'front' ? 'back' : 'front'}.`}
            >
              <motion.div
                className="relative w-full aspect-[85/55] card-preserve-3d"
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
                {/* Front Face */}
                <div className="absolute inset-0 card-backface-hidden rounded-xl overflow-hidden shadow-[0_20px_48px_-14px_rgba(18,24,28,0.18)] border border-black/8">
                  <BusinessCardFront
                    data={data}
                    palette={palette}
                    showGuides={showGuides}
                  />
                </div>

                {/* Back Face */}
                <div className="absolute inset-0 card-backface-hidden card-rotate-y-180 rounded-xl overflow-hidden shadow-[0_20px_48px_-14px_rgba(18,24,28,0.18)] border border-black/8">
                  <BusinessCardBack
                    data={data}
                    palette={palette}
                    backVariant={backVariant}
                    qrMode={qrMode}
                    showGuides={showGuides}
                  />
                </div>
              </motion.div>
            </div>

            {/* Subtle Side Indicator */}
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
                Front Face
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
                Back Face (QR)
              </button>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[11px] text-[#6B747D]">
                85 × 55 mm
              </span>
            </div>
          </div>
        ) : (
          <div className="w-full grid grid-cols-1 xl:grid-cols-2 gap-6 items-center">
            <div className="flex flex-col gap-2.5">
              <div className="rounded-xl overflow-hidden shadow-[0_16px_38px_-12px_rgba(18,24,28,0.16)] border border-black/8">
                <BusinessCardFront
                  data={data}
                  palette={palette}
                  showGuides={showGuides}
                />
              </div>
              <span className="text-xs font-medium text-[#5A626A]">
                Front · Contact & Role Identity
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              <div className="rounded-xl overflow-hidden shadow-[0_16px_38px_-12px_rgba(18,24,28,0.16)] border border-black/8">
                <BusinessCardBack
                  data={data}
                  palette={palette}
                  backVariant={backVariant}
                  qrMode={qrMode}
                  showGuides={showGuides}
                />
              </div>
              <span className="text-xs font-medium text-[#5A626A]">
                Back · Brand Mark & Scannable QR
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
