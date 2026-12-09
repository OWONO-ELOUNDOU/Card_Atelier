/**
 * Input sanitization and encoding utilities to prevent XSS, control-character
 * injection in vCard payloads, and malformed XML in exported SVG documents.
 */

const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/g;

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
 * Normalizes a website URL safely, rejecting dangerous schemes (e.g., javascript:, data:).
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
 * Escapes XML entities for safe SVG generation without template injection.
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
