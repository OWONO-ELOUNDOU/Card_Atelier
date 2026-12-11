/**
 * Input sanitization, image file validation, magic-byte inspection,
 * and encoding utilities to prevent XSS, URL scheme abuse, and malformed XML.
 */

const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/g;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DATA_URL_LENGTH = 2_500_000;

/**
 * Strips ASCII control characters and limits length for safe plain-text display.
 */
export function sanitizeText(value: string, maxLength = 120): string {
  return value.replace(CONTROL_CHARS_REGEX, '').slice(0, maxLength);
}

/**
 * Validates and normalizes hex color tokens so crafted strings cannot inject CSS or XML.
 */
export function sanitizeHexColor(value: string, fallback = '#1E2D2A'): string {
  const trimmed = value.trim();
  if (/^#[0-9A-Fa-f]{3}([0-9A-Fa-f]{3}|[0-9A-Fa-f]{5})?$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

/**
 * Escapes characters reserved in vCard 3.0 property values.
 */
export function escapeVCardField(value: string): string {
  return sanitizeText(value, 160)
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Normalizes a website URL safely using strict URL parsing, allowing only http/https.
 */
export function sanitizeWebsiteUrl(rawUrl: string): string {
  const cleaned = sanitizeText(rawUrl, 160).trim();
  if (!cleaned) {
    return '';
  }

  const lower = cleaned.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:') ||
    lower.startsWith('blob:')
  ) {
    return '';
  }

  const candidate =
    lower.startsWith('https://') || lower.startsWith('http://')
      ? cleaned
      : `https://${cleaned}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    if (!parsed.hostname || parsed.hostname.includes('..')) {
      return '';
    }
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * Validates that a data URL is strictly a safe, bounded raster image (PNG, JPEG, WebP).
 */
export function isSafeRasterDataUrl(value: string | undefined): value is string {
  if (!value || value.length > MAX_DATA_URL_LENGTH) return false;
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

/**
 * Validates uploaded raster image files for MIME type and file size.
 */
export function validateImageUpload(file: File): string | null {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return 'Please upload a PNG, JPG, or WebP image file.';
  }
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return 'Image file size must be between 1 byte and 5 MB.';
  }
  return null;
}

/**
 * Verifies image magic bytes so spoofed MIME extensions (e.g. HTML or SVG renamed to .png)
 * are rejected before rendering or canvas decoding.
 */
export async function verifyImageMagicBytes(file: File): Promise<boolean> {
  try {
    const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (header.length < 4) return false;

    const isPng =
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47;

    const isJpeg =
      header[0] === 0xff &&
      header[1] === 0xd8 &&
      header[2] === 0xff;

    const isWebp =
      header.length >= 12 &&
      header[0] === 0x52 &&
      header[1] === 0x49 &&
      header[2] === 0x46 &&
      header[3] === 0x46 &&
      header[8] === 0x57 &&
      header[9] === 0x45 &&
      header[10] === 0x42 &&
      header[11] === 0x50;

    return isPng || isJpeg || isWebp;
  } catch {
    return false;
  }
}

/**
 * Escapes XML entities for safe SVG generation.
 */
export function escapeXml(value: string): string {
  return sanitizeText(value, 240)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Produces a safe slug for downloaded filenames.
 */
export function sanitizeFilename(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'business-card';
}
