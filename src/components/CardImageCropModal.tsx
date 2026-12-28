import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Check,
  RotateCcw,
  RotateCw,
  X,
} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {useLanguage} from '../i18n/LanguageContext';
import type {CardDimensionSpec} from '../types/card';

interface CardImageCropModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageDataUrl: string;
  fileName: string;
  dimension: CardDimensionSpec;
  onApply: (croppedFile: File) => Promise<void> | void;
}

/**
 * Pure client-side HTML5 Canvas image editor for rotating, straightening skewed
 * phone photos, and cropping them cleanly to match the active card millimeter ratio.
 */
export const CardImageCropModal: React.FC<CardImageCropModalProps> = ({
  isOpen,
  onClose,
  imageDataUrl,
  fileName,
  dimension,
  onApply,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const {t} = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{startX: number; startY: number; origX: number; origY: number} | null>(null);

  const [baseRotation, setBaseRotation] = useState(0); // 0, 90, 180, 270
  const [fineAngle, setFineAngle] = useState(0); // -15..+15 deg
  const [zoom, setZoom] = useState(1); // 1..3
  const [offset, setOffset] = useState({x: 0, y: 0});
  const [imageReady, setImageReady] = useState(false);
  const [isApplying, setIsApplying] = useState(false);

  const aspect = dimension.widthMm / dimension.heightMm;
  const previewW = 520;
  const previewH = Math.round(previewW / aspect);

  useEffect(() => {
    if (!isOpen) return;
    setBaseRotation(0);
    setFineAngle(0);
    setZoom(1);
    setOffset({x: 0, y: 0});
    setImageReady(false);

    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      setImageReady(true);
    };
    img.src = imageDataUrl;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isApplying) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, imageDataUrl, isApplying, onClose]);

  const drawScene = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number, scaleFactor = 1) => {
      const img = imgRef.current;
      ctx.save();
      ctx.fillStyle = '#F4F6F7';
      ctx.fillRect(0, 0, width, height);

      if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        ctx.restore();
        return;
      }

      const totalRad = ((baseRotation + fineAngle) * Math.PI) / 180;
      const isQuarterTurn = Math.abs(baseRotation % 180) === 90;
      const orientedW = isQuarterTurn ? img.naturalHeight : img.naturalWidth;
      const orientedH = isQuarterTurn ? img.naturalWidth : img.naturalHeight;

      // Cover scale ensures the card frame starts completely filled even when rotated slightly
      const coverScale = Math.max(width / orientedW, height / orientedH);
      const effectiveScale = coverScale * zoom;

      ctx.translate(
        width / 2 + offset.x * scaleFactor,
        height / 2 + offset.y * scaleFactor,
      );
      ctx.rotate(totalRad);
      ctx.scale(effectiveScale, effectiveScale);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      ctx.restore();
    },
    [baseRotation, fineAngle, zoom, offset],
  );

  useEffect(() => {
    if (!isOpen || !imageReady) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    drawScene(ctx, previewW, previewH, 1);

    // Subtle rule-of-thirds alignment grid to help level crooked photos
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i += 1) {
      const gx = (previewW / 3) * i;
      const gy = (previewH / 3) * i;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, previewH);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(previewW, gy);
      ctx.stroke();
    }
    ctx.restore();
  }, [isOpen, imageReady, drawScene, previewW, previewH]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas?.getBoundingClientRect();
    const cssToLogical = rect && rect.width > 0 ? previewW / rect.width : 1;
    const dx = (e.clientX - dragRef.current.startX) * cssToLogical;
    const dy = (e.clientY - dragRef.current.startY) * cssToLogical;
    setOffset({
      x: Math.max(-previewW * 0.75, Math.min(previewW * 0.75, dragRef.current.origX + dx)),
      y: Math.max(-previewH * 0.75, Math.min(previewH * 0.75, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleReset = () => {
    setBaseRotation(0);
    setFineAngle(0);
    setZoom(1);
    setOffset({x: 0, y: 0});
  };

  const handleApply = async () => {
    if (!imgRef.current || isApplying) return;
    setIsApplying(true);
    try {
      const exportW = 1280;
      const exportH = Math.round(exportW / aspect);
      const scaleFactor = exportW / previewW;
      const offscreen = document.createElement('canvas');
      offscreen.width = exportW;
      offscreen.height = exportH;
      const ctx = offscreen.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable.');
      drawScene(ctx, exportW, exportH, scaleFactor);

      const blob = await new Promise<Blob>((resolve, reject) => {
        offscreen.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Could not encode cropped image.'))),
          'image/jpeg',
          0.92,
        );
      });

      const baseName = fileName.replace(/\.[^.]+$/, '') || 'card';
      const croppedFile = new File([blob], `${baseName}-cropped.jpg`, {
        type: 'image/jpeg',
      });
      await onApply(croppedFile);
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="crop-modal-backdrop"
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: prefersReducedMotion ? 0 : 0.16}}
          className="fixed inset-0 z-50 bg-[#171A1D]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!isApplying) onClose();
          }}
        >
          <motion.div
            key="crop-modal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="crop-modal-title"
            initial={prefersReducedMotion ? {opacity: 1} : {opacity: 0, scale: 0.96, y: 8}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, scale: 0.96, y: 8}}
            transition={{duration: prefersReducedMotion ? 0 : 0.18, ease: [0.16, 1, 0.3, 1]}}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white border border-[#E2E6EA] rounded-2xl p-6 shadow-xl flex flex-col gap-4"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="crop-modal-title"
                  className="font-display text-base font-semibold text-[#171A1D]"
                >
                  {t.cropModalTitle}
                </h2>
                <p className="text-xs text-[#5A626A] mt-0.5 leading-relaxed">
                  {t.cropModalDesc}
                </p>
              </div>
              <button
                type="button"
                disabled={isApplying}
                onClick={onClose}
                aria-label={t.closeLabel}
                className="p-2 rounded-lg text-[#5A626A] hover:text-[#171A1D] hover:bg-[#F4F6F7] disabled:opacity-50 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Interactive Crop Canvas */}
            <div className="rounded-xl border border-[#DCE0E5] bg-[#EAECEF] p-3 flex flex-col items-center gap-2">
              <canvas
                ref={canvasRef}
                width={previewW}
                height={previewH}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="w-full max-w-[520px] rounded-lg border border-black/15 cursor-grab active:cursor-grabbing touch-none"
                style={{aspectRatio: `${dimension.widthMm} / ${dimension.heightMm}`}}
              />
              <span className="text-[11px] text-[#5A626A]">
                {t.cropDragHint} · {dimension.label}
              </span>
            </div>

            {/* Rotate, Straighten & Zoom Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#171A1D]">
                    {t.cropStraighten}
                  </span>
                  <span className="font-mono text-[11px] text-[#5A626A] tabular-nums">
                    {fineAngle > 0 ? `+${fineAngle.toFixed(1)}` : fineAngle.toFixed(1)}°
                  </span>
                </div>
                <input
                  type="range"
                  min={-15}
                  max={15}
                  step={0.5}
                  value={fineAngle}
                  onChange={(e) => setFineAngle(Number(e.target.value))}
                  className="w-full accent-[#1E2D2A] cursor-pointer"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#171A1D]">
                    {t.cropZoom}
                  </span>
                  <span className="font-mono text-[11px] text-[#5A626A] tabular-nums">
                    {zoom.toFixed(2)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-[#1E2D2A] cursor-pointer"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#ECEFF2]">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBaseRotation((prev) => (prev - 90) % 360)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.cropRotateLeft}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBaseRotation((prev) => (prev + 90) % 360)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.cropRotateRight}</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-2.5 py-2 text-xs font-medium text-[#5A626A] hover:text-[#171A1D] cursor-pointer"
                >
                  {t.cropReset}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isApplying}
                  onClick={onClose}
                  className="px-3 py-2 rounded-lg border border-[#DCE0E5] bg-white text-xs font-medium text-[#171A1D] hover:bg-[#F5F7F8] cursor-pointer"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="button"
                  disabled={!imageReady || isApplying}
                  onClick={() => void handleApply()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E2D2A] text-xs font-medium text-white hover:bg-[#2B3F3B] disabled:opacity-50 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isApplying ? t.cropApplying : t.cropApply}</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
