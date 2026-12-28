import {describe, expect, it} from 'vitest';
import {CARD_DIMENSIONS, CURATED_PALETTES, STARTER_PRESETS} from '../../data/palettes';
import {
  DEFAULT_AVATAR_STYLE,
  getAvatarCornerRadiusRatio,
  getAvatarCssBorderRadius,
  normalizeAvatarStyle,
  resolveAvatarBorderColor,
} from '../avatarStyle';
import {generateFrontCardSvg} from '../svgExport';

const SAFE_TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('avatarStyle helpers', () => {
  it('defaults to circular mask with solid 2px accent border', () => {
    expect(normalizeAvatarStyle(undefined)).toEqual(DEFAULT_AVATAR_STYLE);
    expect(normalizeAvatarStyle(null)).toEqual({
      shape: 'circle',
      borderStyle: 'solid',
      borderWidth: 2,
      borderColorMode: 'accent',
    });
  });

  it('rejects invalid style fields and falls back safely', () => {
    const normalized = normalizeAvatarStyle({
      shape: 'hexagon' as never,
      borderStyle: 'dashed' as never,
      borderWidth: 99 as never,
      borderColorMode: 'neon' as never,
    });
    expect(normalized).toEqual(DEFAULT_AVATAR_STYLE);
  });

  it('resolves palette border colors and corner radius ratios consistently', () => {
    const palette = CURATED_PALETTES[0];
    expect(resolveAvatarBorderColor('accent', palette)).toBe(palette.secondary);
    expect(resolveAvatarBorderColor('primary', palette)).toBe(palette.primary);
    expect(resolveAvatarBorderColor('border', palette)).toBe(palette.borderColor);
    expect(resolveAvatarBorderColor('light', palette)).toBe('#FFFFFF');

    expect(getAvatarCornerRadiusRatio('circle')).toBe(0.5);
    expect(getAvatarCornerRadiusRatio('rounded')).toBe(0.22);
    expect(getAvatarCornerRadiusRatio('square')).toBe(0);
    expect(getAvatarCssBorderRadius('circle')).toBe('9999px');
  });

  it('embeds clipped circular avatar in SVG export and blocks unsafe URLs', () => {
    const palette = CURATED_PALETTES[0];
    const dimension = CARD_DIMENSIONS[0];
    const withAvatar = {
      ...STARTER_PRESETS[0],
      layoutId: 'minimal-split' as const,
      customAvatarDataUrl: SAFE_TINY_PNG,
      avatarStyle: {
        shape: 'circle' as const,
        borderStyle: 'ring' as const,
        borderWidth: 2 as const,
        borderColorMode: 'accent' as const,
      },
    };
    const svg = generateFrontCardSvg(withAvatar, palette, dimension);
    expect(svg).toContain('clipPath id="frontAvatarClip"');
    expect(svg).toContain('<circle');
    expect(svg).toContain('preserveAspectRatio="xMidYMid slice"');
    expect(svg).toContain(`stroke="${palette.secondary}"`);

    const withUnsafe = {
      ...withAvatar,
      customAvatarDataUrl: 'data:image/svg+xml;base64,PHN2Zy8+',
    };
    const safeSvg = generateFrontCardSvg(withUnsafe, palette, dimension);
    expect(safeSvg).not.toContain('frontAvatarClip');
    expect(safeSvg).not.toContain('data:image/svg+xml');
  });
});
