import type {
  BusinessCardData,
  CardDesignConfig,
  CardLinkShortcut,
  QrPayloadMode,
} from '../types/card';
import {escapeVCardField, sanitizeText, sanitizeWebsiteUrl} from './sanitization';

/**
 * Extracts primary and secondary phone numbers from a slash-separated string.
 */
function extractPhoneNumbers(rawPhone: string): string[] {
  return rawPhone
    .split('/')
    .map((part) => sanitizeText(part, 40).trim())
    .filter(Boolean);
}

/**
 * Formats a full vCard 3.0 payload for direct smartphone contact saving,
 * including optional digital NFC link shortcuts.
 */
export function buildVCardPayload(
  data: BusinessCardData,
  linkShortcuts: CardLinkShortcut[] = [],
): string {
  const safeName = escapeVCardField(data.fullName.trim() || 'Contact');
  const nameParts = data.fullName.trim().split(/\s+/);
  const firstName = escapeVCardField(nameParts[0] || '');
  const lastName = escapeVCardField(nameParts.slice(1).join(' ') || '');

  const roles = [data.primaryRole.trim(), data.secondaryRole.trim()]
    .filter(Boolean)
    .join(' / ');

  const lines: string[] = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${lastName};${firstName};;;`,
    `FN:${safeName}`,
  ];

  if (data.companyName.trim()) {
    lines.push(`ORG:${escapeVCardField(data.companyName.trim())}`);
  }
  if (roles) {
    lines.push(`TITLE:${escapeVCardField(roles)}`);
  }

  for (const phone of extractPhoneNumbers(data.phone)) {
    lines.push(`TEL;TYPE=CELL,VOICE:${escapeVCardField(phone)}`);
  }

  if (data.email.trim()) {
    lines.push(`EMAIL;TYPE=INTERNET,WORK:${escapeVCardField(data.email.trim())}`);
  }

  if (data.location.trim()) {
    lines.push(`ADR;TYPE=WORK:;;${escapeVCardField(data.location.trim())};;;;`);
  }

  const safeUrl = sanitizeWebsiteUrl(data.website);
  if (safeUrl) {
    lines.push(`URL:${escapeVCardField(safeUrl)}`);
  }

  for (const shortcut of linkShortcuts) {
    const safeShortcutUrl = sanitizeWebsiteUrl(shortcut.url);
    const safeLabel = sanitizeText(shortcut.label, 32).trim();
    if (!safeShortcutUrl || !safeLabel) continue;
    lines.push(
      `X-SOCIALPROFILE;TYPE=${escapeVCardField(safeLabel)}:${escapeVCardField(safeShortcutUrl)}`,
    );
  }

  lines.push('END:VCARD');
  return lines.join('\r\n');
}

/**
 * Returns the active string payload encoded into the QR code on the card back.
 */
export function getQrPayload(
  data: BusinessCardData,
  mode: QrPayloadMode,
  linkShortcuts: CardLinkShortcut[] = [],
): string {
  if (mode === 'website') {
    const safeUrl = sanitizeWebsiteUrl(data.website);
    return safeUrl || 'https://korsa-systems.com';
  }
  return buildVCardPayload(data, linkShortcuts);
}

/**
 * Resolves the active NFC tap action payload (vCard .vcf, primary website, or chosen shortcut URL).
 */
export function getNfcTapPayload(config: CardDesignConfig): {
  actionLabel: string;
  targetUrl?: string;
  payload: string;
} {
  const nfc = config.nfcConfig;
  const shortcuts = config.linkShortcuts ?? [];

  if (nfc?.tapAction === 'shortcut') {
    const selected =
      shortcuts.find((s) => s.id === nfc.primaryShortcutId) ?? shortcuts[0];
    const safeUrl = selected ? sanitizeWebsiteUrl(selected.url) : '';
    if (safeUrl && selected) {
      return {
        actionLabel: selected.label || 'Link Shortcut',
        targetUrl: safeUrl,
        payload: safeUrl,
      };
    }
  }

  if (nfc?.tapAction === 'website') {
    const safeSite = sanitizeWebsiteUrl(config.data.website);
    if (safeSite) {
      return {
        actionLabel: 'Website URL',
        targetUrl: safeSite,
        payload: safeSite,
      };
    }
  }

  return {
    actionLabel: 'vCard Contact (.vcf)',
    payload: buildVCardPayload(config.data, shortcuts),
  };
}

/**
 * Triggers a client-side file download from a text or SVG blob.
 */
export function downloadTextFile(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
