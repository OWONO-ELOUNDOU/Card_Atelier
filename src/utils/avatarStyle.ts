import type {
  AvatarBorderColorMode,
  AvatarBorderStyle,
  AvatarMaskShape,
  AvatarStyle,
  ColorPalette,
} from '../types/card';
import {sanitizeHexColor} from './sanitization';

/**
 * Default styling for uploaded profile portraits (circular mask + accent hairline border).
 */
export const DEFAULT_AVATAR_STYLE: AvatarStyle = {
  shape: 'circle',
  borderStyle: 'solid',
  borderWidth: 2,
  borderColorMode: 'accent',
};

const VALID_SHAPES = new Set<AvatarMaskShape>(['circle', 'rounded', 'square']);
const VALID_BORDER_STYLES = new Set<AvatarBorderStyle>([
  'none',
  'solid',
  'ring',
  'double',
]);
const VALID_COLOR_MODES = new Set<AvatarBorderColorMode>([
  'accent',
  'primary',
  'border',
  'light',
]);

/**
 * Normalizes untrusted or partial avatar styling into a strict valid AvatarStyle.
 */
export function normalizeAvatarStyle(
  raw?: Partial<AvatarStyle> | null,
): AvatarStyle {
  const shape: AvatarMaskShape =
    raw?.shape && VALID_SHAPES.has(raw.shape)
      ? raw.shape
      : DEFAULT_AVATAR_STYLE.shape;

  const borderStyle: AvatarBorderStyle =
    raw?.borderStyle && VALID_BORDER_STYLES.has(raw.borderStyle)
      ? raw.borderStyle
      : DEFAULT_AVATAR_STYLE.borderStyle;

  const borderWidth: 1 | 2 | 3 =
    raw?.borderWidth === 1 || raw?.borderWidth === 2 || raw?.borderWidth === 3
      ? raw.borderWidth
      : DEFAULT_AVATAR_STYLE.borderWidth;

  const borderColorMode: AvatarBorderColorMode =
    raw?.borderColorMode && VALID_COLOR_MODES.has(raw.borderColorMode)
      ? raw.borderColorMode
      : DEFAULT_AVATAR_STYLE.borderColorMode;

  return {
    shape,
    borderStyle,
    borderWidth,
    borderColorMode,
  };
}

/**
 * Resolves the border stroke color from the active card palette using safe hex sanitization.
 */
export function resolveAvatarBorderColor(
  mode: AvatarBorderColorMode,
  palette: ColorPalette,
): string {
  switch (mode) {
    case 'primary':
      return sanitizeHexColor(palette.primary, '#1E2D2A');
    case 'border':
      return sanitizeHexColor(palette.borderColor, '#D6E0DC');
    case 'light':
      return '#FFFFFF';
    case 'accent':
    default:
      return sanitizeHexColor(palette.secondary, '#5D7D74');
  }
}

/**
 * Returns the corner radius ratio (0 = sharp square, 0.22 = rounded square, 0.5 = circle)
 * shared identically across React preview, vector SVG export, and 300 DPI canvas export.
 */
export function getAvatarCornerRadiusRatio(shape: AvatarMaskShape): number {
  if (shape === 'circle') return 0.5;
  if (shape === 'rounded') return 0.22;
  return 0;
}

/**
 * Returns the CSS border-radius value matching the SVG/Canvas geometry.
 */
export function getAvatarCssBorderRadius(shape: AvatarMaskShape): string {
  if (shape === 'circle') return '9999px';
  if (shape === 'rounded') return '22%';
  return '0px';
}
