/**
 * Input sanitization, image file validation, and encoding utilities
 * to prevent XSS, control-character injection, and malformed XML.
 */

const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/g;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Strips ASCII control characters and limits length for safe plain-text display.
 */
export function sanitizeText(value: string, maxLength = 120): string {
  return value.replace(CONTROL_CHARS_REGEX, '').slice(0, maxLength);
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
 * Normalizes a website URL safely, rejecting dangerous schemes.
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
    lower.startsWith('vbscript:')
  ) {
    return '';
  }

  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    return cleaned;
  }

  return `https://${cleaned}`;
}

/**
 * Validates that a data URL is strictly a safe raster image (PNG, JPEG, WebP).
 */
export function isSafeRasterDataUrl(value: string | undefined): value is string {
  if (!value) return false;
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

/**
 * Validates uploaded raster image files for MIME type and file size.
 */
export function validateImageUpload(file: File): string | null {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return 'Please upload a PNG, JPG, or WebP image file.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'Image file size must be 5 MB or smaller.';
  }
  return null;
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
