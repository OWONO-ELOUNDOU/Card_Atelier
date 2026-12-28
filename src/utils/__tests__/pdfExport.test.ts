import {describe, expect, it} from 'vitest';
import {CARD_DIMENSIONS} from '../../data/palettes';
import {
  computeMultiUpA4Geometry,
  computePdfSheetGeometry,
} from '../pdfExport';

describe('pdfExport geometry', () => {
  it('computes exact EU trim box, bleed box, and 8 corner crop marks', () => {
    const eu = CARD_DIMENSIONS.find((d) => d.id === 'eu-standard')!;
    const geom = computePdfSheetGeometry(eu, true);

    expect(geom.orientation).toBe('landscape');
    expect(geom.trimW).toBe(eu.widthMm);
    expect(geom.trimH).toBe(eu.heightMm);
    expect(geom.bleedMm).toBe(eu.bleedMm);
    expect(geom.pageWidthMm).toBe(eu.widthMm + (eu.bleedMm + 6) * 2);
    expect(geom.pageHeightMm).toBe(eu.heightMm + (eu.bleedMm + 6) * 2);
    expect(geom.trimX).toBe(6 + eu.bleedMm);
    expect(geom.trimY).toBe(6 + eu.bleedMm);
    expect(geom.cropMarks).toHaveLength(8);
  });

  it('omits crop marks and bleed padding when disabled', () => {
    const us = CARD_DIMENSIONS.find((d) => d.id === 'us-standard')!;
    const geom = computePdfSheetGeometry(us, false);

    expect(geom.bleedMm).toBe(0);
    expect(geom.marginMm).toBe(0);
    expect(geom.pageWidthMm).toBe(us.widthMm);
    expect(geom.pageHeightMm).toBe(us.heightMm);
    expect(geom.cropMarks).toHaveLength(0);
  });

  it('centers A4 multi-up slots symmetrically for standard and square cards', () => {
    const eu = CARD_DIMENSIONS.find((d) => d.id === 'eu-standard')!;
    const sq = CARD_DIMENSIONS.find((d) => d.id === 'square-modern')!;

    const euSheet = computeMultiUpA4Geometry(eu);
    expect(euSheet.slots).toHaveLength(8);
    expect(euSheet.slots[0].x).toBeGreaterThan(0);
    expect(euSheet.slots[0].y).toBeGreaterThan(0);

    const sqSheet = computeMultiUpA4Geometry(sq);
    expect(sqSheet.slots).toHaveLength(6);
    expect(sqSheet.slots[0].w).toBe(sq.widthMm);
    expect(sqSheet.slots[0].h).toBe(sq.heightMm);
  });
});
