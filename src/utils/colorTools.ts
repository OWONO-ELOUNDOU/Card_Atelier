import type {ColorPalette, UploadedCardAnalysis} from '../types/card';
import {sanitizeHexColor, verifyImageMagicBytes} from './sanitization';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex({r, g, b}: RgbColor): string {
  const toHex = (v: number) => clampByte(v).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function relativeLuminance(rgb: RgbColor): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

/**
 * Computes WCAG 2.1 contrast ratio between two hex colors (e.g. "11.6:1").
 */
export function computeContrastRatio(hexA: string, hexB: string): string {
  const lumA = relativeLuminance(hexToRgb(hexA));
  const lumB = relativeLuminance(hexToRgb(hexB));
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  const ratio = (lighter + 0.05) / (darker + 0.05);
  return `${ratio.toFixed(1)}:1`;
}

function mixRgb(a: RgbColor, b: RgbColor, weightB: number): RgbColor {
  const w = Math.max(0, Math.min(1, weightB));
  return {
    r: a.r * (1 - w) + b.r * w,
    g: a.g * (1 - w) + b.g * w,
    b: a.b * (1 - w) + b.b * w,
  };
}

function rgbToHsl({r, g, b}: RgbColor): {h: number; s: number; l: number} {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {h, s, l};
}

function hslToRgb(h: number, s: number, l: number): RgbColor {
  if (s === 0) {
    const v = clampByte(l * 255);
    return {r: v, g: v, b: v};
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: clampByte(hue2rgb(p, q, h + 1 / 3) * 255),
    g: clampByte(hue2rgb(p, q, h) * 255),
    b: clampByte(hue2rgb(p, q, h - 1 / 3) * 255),
  };
}

/**
 * Builds a complete, contrast-checked ColorPalette from 4 user-chosen hex colors.
 */
export function buildCustomPalette(
  primary: string,
  secondary: string,
  gradientStart: string,
  gradientEnd: string,
  name = 'Custom Palette',
): ColorPalette {
  const safePrimary = sanitizeHexColor(primary, '#1E2D2A');
  const safeSecondary = sanitizeHexColor(secondary, '#5D7D74');
  const safeStart = sanitizeHexColor(gradientStart, '#FCFDFC');
  const safeEnd = sanitizeHexColor(gradientEnd, '#EDF2EF');

  const bgLum = relativeLuminance(hexToRgb(safeStart));
  const isDarkFront = bgLum < 0.35;

  const primaryRgb = hexToRgb(safePrimary);
  const bgRgb = hexToRgb(safeStart);
  const mutedHex = rgbToHex(mixRgb(primaryRgb, bgRgb, 0.34));
  const borderHex = rgbToHex(
    mixRgb(bgRgb, hexToRgb(safeSecondary), isDarkFront ? 0.25 : 0.18),
  );

  const backStart = isDarkFront ? '#F8F9FA' : safePrimary;
  const backEnd = isDarkFront
    ? '#EDF1F4'
    : rgbToHex(mixRgb(primaryRgb, {r: 255, g: 255, b: 255}, 0.1));
  const backText = isDarkFront ? '#192127' : '#F6F8F7';
  const backMuted = isDarkFront
    ? '#52606D'
    : rgbToHex(mixRgb(hexToRgb(safeSecondary), {r: 255, g: 255, b: 255}, 0.55));

  return {
    id: 'custom',
    name,
    description: 'User-customized harmonious color system.',
    primary: safePrimary,
    secondary: safeSecondary,
    mutedText: mutedHex,
    gradientStart: safeStart,
    gradientEnd: safeEnd,
    borderColor: borderHex,
    backGradientStart: backStart,
    backGradientEnd: backEnd,
    backText,
    backMutedText: backMuted,
    contrastRatio: computeContrastRatio(safePrimary, safeStart),
    isDarkFront,
  };
}

export const MAX_LOGO_DATA_URL_LENGTH = 85_000;

function renderScaledLogo(
  img: HTMLImageElement,
  maxDim: number,
  mimeType: 'image/webp' | 'image/png',
  quality?: number,
): string {
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
  const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context unavailable.');
  }
  ctx.drawImage(img, 0, 0, targetW, targetH);
  return quality !== undefined
    ? canvas.toDataURL(mimeType, quality)
    : canvas.toDataURL(mimeType);
}

/**
 * Validates magic bytes, resizes logos to at most 320px, and exports an adapted
 * WebP (or PNG fallback) data URL capped for fast rendering and cross-device sync.
 */
export async function optimizeLogoImageFile(file: File): Promise<string> {
  const validHeader = await verifyImageMagicBytes(file);
  if (!validHeader) {
    throw new Error('The selected file is not a valid PNG, JPG, or WebP image.');
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode logo image.'));
    };
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        reject(new Error('Logo image has invalid dimensions.'));
        return;
      }

      try {
        const attempts: Array<{maxDim: number; quality: number}> = [
          {maxDim: 320, quality: 0.85},
          {maxDim: 320, quality: 0.72},
          {maxDim: 320, quality: 0.58},
          {maxDim: 256, quality: 0.72},
          {maxDim: 224, quality: 0.6},
          {maxDim: 160, quality: 0.6},
        ];

        for (const attempt of attempts) {
          const webpUrl = renderScaledLogo(img, attempt.maxDim, 'image/webp', attempt.quality);
          if (
            webpUrl.startsWith('data:image/webp;base64,') &&
            webpUrl.length <= MAX_LOGO_DATA_URL_LENGTH
          ) {
            resolve(webpUrl);
            return;
          }
        }

        // Fallback for browsers without WebP canvas encoding support
        for (const maxDim of [256, 192, 144, 112]) {
          const pngUrl = renderScaledLogo(img, maxDim, 'image/png');
          if (pngUrl.length <= MAX_LOGO_DATA_URL_LENGTH) {
            resolve(pngUrl);
            return;
          }
        }

        reject(
          new Error(
            'This logo is too detailed to sync safely. Please upload a simpler PNG or WebP mark.',
          ),
        );
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to optimize logo image.'));
      }
    };
    img.src = objectUrl;
  });
}

function renderCroppedAvatar(
  img: HTMLImageElement,
  size: number,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number,
): string {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  const side = Math.min(natW, natH);
  const srcX = Math.max(0, (natW - side) / 2);
  // Bias slightly toward the upper third on vertical portraits so faces stay centered
  const srcY = natH > natW ? Math.max(0, (natH - side) * 0.22) : Math.max(0, (natH - side) / 2);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas context unavailable.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, srcX, srcY, side, side, 0, 0, size, size);
  return canvas.toDataURL(mimeType, quality);
}

/**
 * Validates magic bytes, applies a portrait-friendly square crop, resizes to at most 280×280,
 * and encodes a compact WebP (or JPEG fallback) data URL capped for safe cloud sync.
 */
export async function optimizeAvatarImageFile(file: File): Promise<string> {
  const validHeader = await verifyImageMagicBytes(file);
  if (!validHeader) {
    throw new Error('The selected file is not a valid PNG, JPG, or WebP image.');
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode portrait image.'));
    };
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        reject(new Error('Portrait image has invalid dimensions.'));
        return;
      }

      try {
        const attempts: Array<{size: number; quality: number}> = [
          {size: 280, quality: 0.86},
          {size: 280, quality: 0.74},
          {size: 256, quality: 0.78},
          {size: 256, quality: 0.64},
          {size: 224, quality: 0.62},
          {size: 192, quality: 0.58},
        ];

        for (const attempt of attempts) {
          const webpUrl = renderCroppedAvatar(img, attempt.size, 'image/webp', attempt.quality);
          if (
            webpUrl.startsWith('data:image/webp;base64,') &&
            webpUrl.length <= MAX_LOGO_DATA_URL_LENGTH
          ) {
            resolve(webpUrl);
            return;
          }
        }

        // JPEG fallback for browsers without WebP canvas encoding support
        for (const attempt of attempts) {
          const jpegUrl = renderCroppedAvatar(img, attempt.size, 'image/jpeg', attempt.quality);
          if (
            jpegUrl.startsWith('data:image/jpeg;base64,') &&
            jpegUrl.length <= MAX_LOGO_DATA_URL_LENGTH
          ) {
            resolve(jpegUrl);
            return;
          }
        }

        reject(
          new Error(
            'This portrait photo could not be compressed safely. Please choose a smaller image.',
          ),
        );
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Failed to optimize portrait image.'));
      }
    };
    img.src = objectUrl;
  });
}

/**
 * Reads an uploaded card image file in-browser, extracts dominant colors via HTML5 Canvas,
 * and synthesizes a softer, desaturated harmonious redesign palette.
 */
export async function analyzeUploadedCardFile(
  file: File,
): Promise<UploadedCardAnalysis> {
  const validHeader = await verifyImageMagicBytes(file);
  if (!validHeader) {
    throw new Error('The uploaded file header does not match a valid PNG, JPG, or WebP image.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty image data.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Failed to decode uploaded image.'));
      img.onload = () => {
        const sampleW = 72;
        const sampleH = 48;
        const canvas = document.createElement('canvas');
        canvas.width = sampleW;
        canvas.height = sampleH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }

        ctx.drawImage(img, 0, 0, sampleW, sampleH);
        const pixels = ctx.getImageData(0, 0, sampleW, sampleH).data;

        const buckets = new Map<string, {sumR: number; sumG: number; sumB: number; count: number}>();
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i];
          const g = pixels[i + 1];
          const b = pixels[i + 2];
          const a = pixels[i + 3];
          if (a < 128) continue;

          // Quantize into 24-step buckets
          const qr = Math.round(r / 28) * 28;
          const qg = Math.round(g / 28) * 28;
          const qb = Math.round(b / 28) * 28;
          const key = `${qr},${qg},${qb}`;
          const existing = buckets.get(key);
          if (existing) {
            existing.sumR += r;
            existing.sumG += g;
            existing.sumB += b;
            existing.count += 1;
          } else {
            buckets.set(key, {sumR: r, sumG: g, sumB: b, count: 1});
          }
        }

        const sorted = Array.from(buckets.values())
          .sort((a, b) => b.count - a.count)
          .map((bucket) => ({
            r: Math.round(bucket.sumR / bucket.count),
            g: Math.round(bucket.sumG / bucket.count),
            b: Math.round(bucket.sumB / bucket.count),
          }));

        // Pick distinct extracted hexes (up to 4)
        const distinct: RgbColor[] = [];
        for (const color of sorted) {
          const isClose = distinct.some(
            (d) =>
              Math.abs(d.r - color.r) +
                Math.abs(d.g - color.g) +
                Math.abs(d.b - color.b) <
              65,
          );
          if (!isClose) {
            distinct.push(color);
          }
          if (distinct.length >= 4) break;
        }

        const extractedHexes = (distinct.length > 0 ? distinct : [{r: 40, g: 55, b: 65}]).map(
          rgbToHex,
        );

        // Synthesize a calm, softer harmonious redesign palette inspired by the dominant hue
        const chromatic =
          distinct.find((c) => rgbToHsl(c).s > 0.18) ?? distinct[0] ?? {r: 45, g: 75, b: 70};
        const baseHsl = rgbToHsl(chromatic);
        const softPrimary = rgbToHex(
          hslToRgb(baseHsl.h, Math.min(0.24, baseHsl.s * 0.45), 0.18),
        );
        const softSecondary = rgbToHex(
          hslToRgb((baseHsl.h + 0.08) % 1, Math.min(0.26, Math.max(0.14, baseHsl.s * 0.4)), 0.44),
        );
        const softSurfaceStart = rgbToHex(hslToRgb(baseHsl.h, 0.12, 0.99));
        const softSurfaceEnd = rgbToHex(hslToRgb(baseHsl.h, 0.16, 0.93));

        const suggestedPalette = buildCustomPalette(
          softPrimary,
          softSecondary,
          softSurfaceStart,
          softSurfaceEnd,
          'Softened Redesign',
        );

        resolve({
          imageDataUrl: dataUrl,
          fileName: file.name,
          width: img.naturalWidth,
          height: img.naturalHeight,
          extractedHexes,
          suggestedPalette,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
