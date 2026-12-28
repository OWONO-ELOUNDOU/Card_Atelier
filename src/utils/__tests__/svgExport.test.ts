import {describe, expect, it} from 'vitest';
import {CARD_DIMENSIONS, CURATED_PALETTES, STARTER_PRESETS} from '../../data/palettes';
import type {CardDesignConfig, CardLayoutId} from '../../types/card';
import {
  fitFontSize,
  generateBackCardSvg,
  generateFrontCardSvg,
  truncateText,
} from '../svgExport';

const ALL_LAYOUTS: CardLayoutId[] = [
  'minimal-split',
  'architectural',
  'centered-editorial',
  'executive-column',
];

describe('svgExport utilities', () => {
  it('truncates long text cleanly with an ellipsis', () => {
    expect(truncateText('Short Name', 20)).toBe('Short Name');
    const truncated = truncateText('Very Long Enterprise Name That Exceeds Limit', 18);
    expect(truncated.length).toBeLessThanOrEqual(18);
    expect(truncated.endsWith('…')).toBe(true);
  });

  it('scales font sizes downward for wide strings while respecting minScale', () => {
    expect(fitFontSize('Hi', 30, 300)).toBe(30);
    const scaled = fitFontSize('A very very long business email address', 20, 120);
    expect(scaled).toBeLessThan(20);
    expect(scaled).toBeGreaterThanOrEqual(14);
  });

  it('generates valid XML-escaped front and back SVGs across all 4 layouts', () => {
    const palette = CURATED_PALETTES[0];
    const dimension = CARD_DIMENSIONS[0];
    const xssConfig: CardDesignConfig = {
      ...STARTER_PRESETS[0],
      data: {
        ...STARTER_PRESETS[0].data,
        fullName: 'Alice <script>alert(1)</script>',
        companyName: 'R&D "Studios"',
      },
      customLogoDataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    };

    for (const layoutId of ALL_LAYOUTS) {
      const frontSvg = generateFrontCardSvg({...xssConfig, layoutId}, palette, dimension);
      expect(frontSvg).toContain(`width="${dimension.widthMm}mm"`);
      expect(frontSvg).toContain(`height="${dimension.heightMm}mm"`);
      expect(frontSvg).not.toContain('<script>');
      expect(frontSvg).toContain('&lt;script&gt;');
      expect(frontSvg).toContain('R&amp;D &quot;Studios&quot;');
      // Unsafe SVG data URL must never be embedded
      expect(frontSvg).not.toContain('data:image/svg+xml');
    }

    const backSvg = generateBackCardSvg(xssConfig, palette, dimension);
    expect(backSvg).toContain(`width="${dimension.widthMm}mm"`);
    expect(backSvg).toContain('Scan to save contact');
    expect(backSvg).not.toContain('<script>');
    expect(backSvg).not.toContain('data:image/svg+xml');
  });

  it('safely embeds verified raster logos and handles compact square-modern format', () => {
    const square = CARD_DIMENSIONS.find((d) => d.id === 'square-modern')!;
    const palette = CURATED_PALETTES[1];
    const safeLogo = 'data:image/png;base64,iVBORw0KGgo=';
    const config: CardDesignConfig = {
      ...STARTER_PRESETS[0],
      dimensionId: square.id,
      customLogoDataUrl: safeLogo,
      data: {
        ...STARTER_PRESETS[0].data,
        fullName: 'Jean-Baptiste Emmanuel Zorg The Third',
        email: 'jean-baptiste.emmanuel.zorg@super-long-enterprise-domain.com',
      },
    };

    const frontSvg = generateFrontCardSvg(config, palette, square);
    expect(frontSvg).toContain('width="65mm"');
    expect(frontSvg).toContain('height="65mm"');
    expect(frontSvg).toContain(`href="${safeLogo}"`);
    expect(frontSvg).toContain('…');
  });
});
