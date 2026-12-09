import type {
  BusinessCardData,
  CardBackVariant,
  ColorPalette,
  QrPayloadMode,
} from '../types/card';
import {escapeXml} from '../utils/sanitization';
import {getQrPayload} from '../utils/vcard';
import {buildQrPathData} from '../components/QrCodeMatrix';

/**
 * Generates a print-ready standalone SVG file for the front of the business card
 * at exact ISO 85mm x 55mm dimensions (viewBox 850 x 550).
 */
export function generateFrontCardSvg(
  data: BusinessCardData,
  palette: ColorPalette,
): string {
  const fullName = escapeXml(data.fullName || 'Hermann Owono');
  const primaryRole = escapeXml(data.primaryRole);
  const secondaryRole = escapeXml(data.secondaryRole);
  const companyName = escapeXml(data.companyName || 'Korsa Systems');
  const companyTagline = escapeXml(data.companyTagline);
  const phone = escapeXml(data.phone);
  const email = escapeXml(data.email);
  const location = escapeXml(data.location);
  const website = escapeXml(data.website);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="85mm" height="55mm" viewBox="0 0 850 550" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="frontBg" x1="0" y1="0" x2="850" y2="550" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${escapeXml(palette.gradientStart)}"/>
      <stop offset="100%" stop-color="${escapeXml(palette.gradientEnd)}"/>
    </linearGradient>
  </defs>
  <rect width="850" height="550" fill="url(#frontBg)"/>
  <circle cx="810" cy="40" r="170" fill="${escapeXml(palette.secondary)}" fill-opacity="0.07"/>

  <!-- Identity -->
  <text x="64" y="106" fill="${escapeXml(palette.primary)}" font-family="Plus Jakarta Sans, DM Sans, sans-serif" font-size="38" font-weight="600" letter-spacing="-0.8">${fullName}</text>
  <text x="64" y="144" fill="${escapeXml(palette.secondary)}" font-family="DM Sans, sans-serif" font-size="21" font-weight="500">${primaryRole}</text>
  <text x="64" y="174" fill="${escapeXml(palette.mutedText)}" font-family="DM Sans, sans-serif" font-size="20" font-weight="400">${secondaryRole}</text>

  <!-- Brand Lockup -->
  <g transform="translate(570, 68)">
    <path d="M7 10.5C7 8.567 8.567 7 10.5 7H20.5C24.6421 7 28 10.3579 28 14.5V16.5H24.2V14.5C24.2 12.4565 22.5435 10.8 20.5 10.8H10.8V25.2H15.5V29H10.5C8.567 29 7 27.433 7 25.5V10.5Z" fill="${escapeXml(palette.primary)}"/>
    <path d="M29 25.5C29 27.433 27.433 29 25.5 29H18.5V25.2H25.2V19.5H19.5C17.0147 19.5 15 17.4853 15 15V13.8H18.8V15C18.8 15.3866 19.1134 15.7 19.5 15.7H25.5C27.433 15.7 29 17.267 29 19.2V25.5Z" fill="${escapeXml(palette.secondary)}"/>
  </g>
  <text x="786" y="96" text-anchor="end" fill="${escapeXml(palette.primary)}" font-family="Plus Jakarta Sans, DM Sans, sans-serif" font-size="24" font-weight="600" letter-spacing="-0.4">${companyName}</text>
  <text x="786" y="122" text-anchor="end" fill="${escapeXml(palette.mutedText)}" font-family="DM Sans, sans-serif" font-size="14" font-weight="400">${companyTagline}</text>

  <!-- Hairline Divider -->
  <line x1="64" y1="305" x2="786" y2="305" stroke="${escapeXml(palette.borderColor)}" stroke-width="1.5"/>

  <!-- Contact Details with Vector Icons -->
  <g transform="translate(64, 376)">
    <!-- Phone -->
    <g transform="translate(0, 0)">
      <path d="M16.5 12.69v2.25a1.5 1.5 0 0 1-1.635 1.5 14.84 14.84 0 0 1-6.472-2.303 14.62 14.62 0 0 1-4.5-4.5A14.84 14.84 0 0 1 1.59 3.105 1.5 1.5 0 0 1 3.082 1.5h2.25a1.5 1.5 0 0 1 1.5 1.29c.095.72.27 1.428.525 2.108a1.5 1.5 0 0 1-.338 1.582l-.952.953a12 12 0 0 0 4.5 4.5l.953-.952a1.5 1.5 0 0 1 1.582-.338c.68.255 1.388.43 2.108.525a1.5 1.5 0 0 1 1.29 1.522Z" stroke="${escapeXml(palette.secondary)}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <text x="30" y="14" fill="${escapeXml(palette.primary)}" font-family="JetBrains Mono, monospace" font-size="18" font-weight="400">${phone}</text>
    </g>

    <!-- Email -->
    <g transform="translate(380, 0)">
      <rect x="1.5" y="3" width="15" height="12" rx="2" stroke="${escapeXml(palette.secondary)}" stroke-width="1.5" fill="none"/>
      <path d="M2 4.5L9 9.5L16 4.5" stroke="${escapeXml(palette.secondary)}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <text x="30" y="14" fill="${escapeXml(palette.primary)}" font-family="DM Sans, sans-serif" font-size="18" font-weight="400">${email}</text>
    </g>

    <!-- Location -->
    <g transform="translate(0, 56)">
      <path d="M15 7.5c0 4.5-6 9-6 9s-6-4.5-6-9a6 6 0 0 1 12 0Z" stroke="${escapeXml(palette.secondary)}" stroke-width="1.5" fill="none"/>
      <circle cx="9" cy="7.5" r="2" stroke="${escapeXml(palette.secondary)}" stroke-width="1.5" fill="none"/>
      <text x="30" y="14" fill="${escapeXml(palette.mutedText)}" font-family="DM Sans, sans-serif" font-size="18" font-weight="400">${location}</text>
    </g>

    <!-- Website -->
    <g transform="translate(380, 56)">
      <circle cx="9" cy="9" r="7.5" stroke="${escapeXml(palette.secondary)}" stroke-width="1.5" fill="none"/>
      <path d="M1.5 9h15M9 1.5a11.5 11.5 0 0 1 3 7.5 11.5 11.5 0 0 1-3 7.5 11.5 11.5 0 0 1-3-7.5 11.5 11.5 0 0 1 3-7.5Z" stroke="${escapeXml(palette.secondary)}" stroke-width="1.5" fill="none"/>
      <text x="30" y="14" fill="${escapeXml(palette.mutedText)}" font-family="DM Sans, sans-serif" font-size="18" font-weight="400">${website}</text>
    </g>
  </g>
</svg>`;
}

/**
 * Generates a print-ready standalone SVG file for the back of the business card
 * including the real vector QR code matrix.
 */
export function generateBackCardSvg(
  data: BusinessCardData,
  palette: ColorPalette,
  backVariant: CardBackVariant,
  qrMode: QrPayloadMode,
): string {
  const isInverse = backVariant === 'inverse';
  const bgStart = isInverse ? palette.backGradientStart : palette.gradientStart;
  const bgEnd = isInverse ? palette.backGradientEnd : palette.gradientEnd;
  const mainText = isInverse ? palette.backText : palette.primary;
  const mutedText = isInverse ? palette.backMutedText : palette.mutedText;
  const accentMark = isInverse
    ? palette.isDarkFront
      ? palette.secondary
      : palette.backMutedText
    : palette.secondary;

  const qrForeground =
    palette.isDarkFront && isInverse
      ? '#192127'
      : isInverse
        ? palette.backGradientStart
        : palette.primary;

  const companyName = escapeXml(data.companyName || 'Korsa Systems');
  const companyTagline = escapeXml(data.companyTagline);
  const fullName = escapeXml(data.fullName);
  const website = escapeXml(data.website);
  const scanLabel =
    qrMode === 'vcard' ? 'Scan to save contact' : 'Scan to open website';

  const qrPayload = getQrPayload(data, qrMode);
  const {moduleCount, pathData} = buildQrPathData(qrPayload);
  const qrRenderSize = 186;
  const scale = qrRenderSize / moduleCount;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="85mm" height="55mm" viewBox="0 0 850 550" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="backBg" x1="0" y1="0" x2="850" y2="550" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${escapeXml(bgStart)}"/>
      <stop offset="100%" stop-color="${escapeXml(bgEnd)}"/>
    </linearGradient>
  </defs>
  <rect width="850" height="550" fill="url(#backBg)"/>
  <circle cx="40" cy="510" r="180" fill="${escapeXml(accentMark)}" fill-opacity="0.07"/>

  <!-- Brand Emblem & Company -->
  <g transform="translate(72, 74) scale(1.65)">
    <path d="M7 10.5C7 8.567 8.567 7 10.5 7H20.5C24.6421 7 28 10.3579 28 14.5V16.5H24.2V14.5C24.2 12.4565 22.5435 10.8 20.5 10.8H10.8V25.2H15.5V29H10.5C8.567 29 7 27.433 7 25.5V10.5Z" fill="${escapeXml(mainText)}"/>
    <path d="M29 25.5C29 27.433 27.433 29 25.5 29H18.5V25.2H25.2V19.5H19.5C17.0147 19.5 15 17.4853 15 15V13.8H18.8V15C18.8 15.3866 19.1134 15.7 19.5 15.7H25.5C27.433 15.7 29 17.267 29 19.2V25.5Z" fill="${escapeXml(accentMark)}"/>
  </g>
  <text x="148" y="106" fill="${escapeXml(mainText)}" font-family="Plus Jakarta Sans, DM Sans, sans-serif" font-size="30" font-weight="600" letter-spacing="-0.5">${companyName}</text>
  <text x="148" y="134" fill="${escapeXml(mutedText)}" font-family="DM Sans, sans-serif" font-size="16" font-weight="400">${companyTagline}</text>

  <!-- Signature -->
  <text x="72" y="438" fill="${escapeXml(mainText)}" font-family="DM Sans, sans-serif" font-size="19" font-weight="500">${fullName}</text>
  <text x="72" y="466" fill="${escapeXml(mutedText)}" font-family="DM Sans, sans-serif" font-size="16" font-weight="400">${website}</text>

  <!-- QR Frame -->
  <rect x="556" y="142" width="218" height="218" rx="18" fill="#FFFFFF" stroke="${escapeXml(palette.borderColor)}" stroke-opacity="0.35"/>
  <g transform="translate(572, 158) scale(${scale.toFixed(4)})">
    <path d="${pathData}" fill="${escapeXml(qrForeground)}"/>
  </g>
  <text x="665" y="394" text-anchor="middle" fill="${escapeXml(mutedText)}" font-family="DM Sans, sans-serif" font-size="15" font-weight="500">${scanLabel}</text>
</svg>`;
}
