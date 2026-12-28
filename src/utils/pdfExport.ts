import {jsPDF} from 'jspdf';
import type {
  CardDesignConfig,
  CardDimensionSpec,
  ColorPalette,
} from '../types/card';
import {
  renderCardBackToPngBlob,
  renderCardFrontToPngBlob,
} from './pngExport';

export interface PdfSheetGeometry {
  pageWidthMm: number;
  pageHeightMm: number;
  orientation: 'landscape' | 'portrait';
  bleedMm: number;
  marginMm: number;
  trimX: number;
  trimY: number;
  trimW: number;
  trimH: number;
  imageX: number;
  imageY: number;
  imageW: number;
  imageH: number;
  cropMarks: Array<{x1: number; y1: number; x2: number; y2: number}>;
}

export interface MultiUpSheetGeometry {
  pageWidthMm: number;
  pageHeightMm: number;
  cols: number;
  rows: number;
  slots: Array<{x: number; y: number; w: number; h: number}>;
}

/**
 * Computes exact physical millimeter coordinates and corner crop marks
 * for a single-card PDF page with bleed allowance.
 */
export function computePdfSheetGeometry(
  dimension: CardDimensionSpec,
  showCropMarks: boolean,
): PdfSheetGeometry {
  const trimW = dimension.widthMm;
  const trimH = dimension.heightMm;
  const bleedMm = showCropMarks ? Math.max(0, dimension.bleedMm) : 0;
  const marginMm = showCropMarks ? 6 : 0;

  const pageWidthMm = Number((trimW + (bleedMm + marginMm) * 2).toFixed(2));
  const pageHeightMm = Number((trimH + (bleedMm + marginMm) * 2).toFixed(2));
  const orientation: 'landscape' | 'portrait' =
    pageWidthMm >= pageHeightMm ? 'landscape' : 'portrait';

  const trimX = Number((marginMm + bleedMm).toFixed(2));
  const trimY = Number((marginMm + bleedMm).toFixed(2));

  // Bleed art box extends slightly beyond the trim box when crop marks are enabled.
  const imageX = marginMm;
  const imageY = marginMm;
  const imageW = Number((trimW + bleedMm * 2).toFixed(2));
  const imageH = Number((trimH + bleedMm * 2).toFixed(2));

  const cropMarks: Array<{x1: number; y1: number; x2: number; y2: number}> = [];
  if (showCropMarks) {
    const gap = Math.max(1, bleedMm + 0.5);
    const len = 4;
    const left = trimX;
    const right = trimX + trimW;
    const top = trimY;
    const bottom = trimY + trimH;

    // Top-left
    cropMarks.push({x1: left - gap - len, y1: top, x2: left - gap, y2: top});
    cropMarks.push({x1: left, y1: top - gap - len, x2: left, y2: top - gap});
    // Top-right
    cropMarks.push({x1: right + gap, y1: top, x2: right + gap + len, y2: top});
    cropMarks.push({x1: right, y1: top - gap - len, x2: right, y2: top - gap});
    // Bottom-left
    cropMarks.push({x1: left - gap - len, y1: bottom, x2: left - gap, y2: bottom});
    cropMarks.push({x1: left, y1: bottom + gap, x2: left, y2: bottom + gap + len});
    // Bottom-right
    cropMarks.push({x1: right + gap, y1: bottom, x2: right + gap + len, y2: bottom});
    cropMarks.push({x1: right, y1: bottom + gap, x2: right, y2: bottom + gap + len});
  }

  return {
    pageWidthMm,
    pageHeightMm,
    orientation,
    bleedMm,
    marginMm,
    trimX,
    trimY,
    trimW,
    trimH,
    imageX,
    imageY,
    imageW,
    imageH,
    cropMarks,
  };
}

/**
 * Computes centered A4 portrait multi-up grid slots in exact millimeters.
 */
export function computeMultiUpA4Geometry(
  dimension: CardDimensionSpec,
): MultiUpSheetGeometry {
  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const gapMm = 6;
  const cols = 2;
  const rows = dimension.id === 'square-modern' ? 3 : 4;

  const gridW = cols * dimension.widthMm + (cols - 1) * gapMm;
  const gridH = rows * dimension.heightMm + (rows - 1) * gapMm;
  const startX = (pageWidthMm - gridW) / 2;
  const startY = (pageHeightMm - gridH) / 2;

  const slots: Array<{x: number; y: number; w: number; h: number}> = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      slots.push({
        x: Number((startX + c * (dimension.widthMm + gapMm)).toFixed(2)),
        y: Number((startY + r * (dimension.heightMm + gapMm)).toFixed(2)),
        w: dimension.widthMm,
        h: dimension.heightMm,
      });
    }
  }

  return {
    pageWidthMm,
    pageHeightMm,
    cols,
    rows,
    slots,
  };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not encode PNG data for PDF export.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read rendered PNG blob.'));
    reader.readAsDataURL(blob);
  });
}

function drawCropMarksForRect(
  pdf: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const gap = 1;
  const len = 3;
  pdf.setDrawColor(100, 108, 116);
  pdf.setLineWidth(0.2);

  // Top-left
  pdf.line(x - gap - len, y, x - gap, y);
  pdf.line(x, y - gap - len, x, y - gap);
  // Top-right
  pdf.line(x + w + gap, y, x + w + gap + len, y);
  pdf.line(x + w, y - gap - len, x + w, y - gap);
  // Bottom-left
  pdf.line(x - gap - len, y + h, x - gap, y + h);
  pdf.line(x, y + h + gap, x, y + h + gap + len);
  // Bottom-right
  pdf.line(x + w + gap, y + h, x + w + gap + len, y + h);
  pdf.line(x + w, y + h + gap, x + w, y + h + gap + len);
}

/**
 * Generates and downloads a 2-page single-file print-ready PDF (Front + Back)
 * at true millimeter dimensions with optional bleed padding and vector crop marks.
 */
export async function downloadCardPrintPdf(
  config: CardDesignConfig,
  palette: ColorPalette,
  dimension: CardDimensionSpec,
  filename: string,
  options: {showCropMarks?: boolean; dpi?: number} = {},
): Promise<void> {
  const showCropMarks = options.showCropMarks ?? true;
  const dpi = options.dpi ?? 300;
  const geom = computePdfSheetGeometry(dimension, showCropMarks);

  const [frontBlob, backBlob] = await Promise.all([
    renderCardFrontToPngBlob(config, palette, dimension, dpi),
    renderCardBackToPngBlob(config, palette, dimension, dpi),
  ]);
  const [frontUrl, backUrl] = await Promise.all([
    blobToDataUrl(frontBlob),
    blobToDataUrl(backBlob),
  ]);

  const pdf = new jsPDF({
    orientation: geom.orientation,
    unit: 'mm',
    format: [geom.pageWidthMm, geom.pageHeightMm],
    compress: true,
  });

  const drawSide = (dataUrl: string) => {
    pdf.addImage(
      dataUrl,
      'PNG',
      geom.imageX,
      geom.imageY,
      geom.imageW,
      geom.imageH,
      undefined,
      'FAST',
    );
    if (showCropMarks) {
      pdf.setDrawColor(80, 88, 96);
      pdf.setLineWidth(0.2);
      for (const line of geom.cropMarks) {
        pdf.line(line.x1, line.y1, line.x2, line.y2);
      }
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(5.5);
      pdf.setTextColor(110, 118, 126);
      pdf.text(
        `TRIM ${dimension.label}  ·  BLEED ${dimension.bleedMm} mm`,
        geom.trimX,
        geom.pageHeightMm - 2.2,
      );
    }
  };

  drawSide(frontUrl);
  pdf.addPage([geom.pageWidthMm, geom.pageHeightMm], geom.orientation);
  drawSide(backUrl);

  pdf.save(filename);
}

/**
 * Generates and downloads a 2-page A4 multi-up PDF sheet (Page 1 = Fronts, Page 2 = Backs)
 * at true millimeter card dimensions with optional corner crop marks.
 */
export async function downloadCardMultiUpPdf(
  config: CardDesignConfig,
  palette: ColorPalette,
  dimension: CardDimensionSpec,
  filename: string,
  options: {showCropMarks?: boolean; dpi?: number} = {},
): Promise<void> {
  const showCropMarks = options.showCropMarks ?? true;
  const dpi = options.dpi ?? 300;
  const geom = computeMultiUpA4Geometry(dimension);

  const [frontBlob, backBlob] = await Promise.all([
    renderCardFrontToPngBlob(config, palette, dimension, dpi),
    renderCardBackToPngBlob(config, palette, dimension, dpi),
  ]);
  const [frontUrl, backUrl] = await Promise.all([
    blobToDataUrl(frontBlob),
    blobToDataUrl(backBlob),
  ]);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const renderPage = (dataUrl: string, label: string) => {
    for (const slot of geom.slots) {
      pdf.addImage(dataUrl, 'PNG', slot.x, slot.y, slot.w, slot.h, undefined, 'FAST');
      if (showCropMarks) {
        drawCropMarksForRect(pdf, slot.x, slot.y, slot.w, slot.h);
      }
    }
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor(110, 118, 126);
    pdf.text(label, 12, geom.pageHeightMm - 7);
  };

  renderPage(
    frontUrl,
    `Card Atelier · Fronts (${geom.slots.length}-Up) · Trim ${dimension.label}`,
  );
  pdf.addPage('a4', 'portrait');
  renderPage(
    backUrl,
    `Card Atelier · Backs (${geom.slots.length}-Up) · Trim ${dimension.label}`,
  );

  pdf.save(filename);
}
