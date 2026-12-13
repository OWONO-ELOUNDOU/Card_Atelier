import {DEFAULT_NFC_CONFIG, FONT_PAIRINGS} from '../data/palettes';
import type {
  BrandEmblemId,
  CardDesignConfig,
  CardDimensionSpec,
  ColorPalette,
} from '../types/card';
import {
  escapeXml,
  isSafeRasterDataUrl,
  sanitizeHexColor,
  sanitizeWebsiteUrl,
} from './sanitization';
import {getQrPayload} from './vcard';
import {buildQrPathData} from '../components/QrCodeMatrix';

function getEmblemPaths(
  emblemId: BrandEmblemId,
  primary: string,
  secondary: string,
): string {
  switch (emblemId) {
    case 'prism':
      return `<polygon points="18,4 32,28 4,28" fill="${primary}" fill-opacity="0.16" stroke="${primary}" stroke-width="2.2" stroke-linejoin="round"/>
        <polygon points="18,12 26,28 10,28" fill="${secondary}"/>`;
    case 'monolith':
      return `<rect x="6" y="6" width="10" height="24" rx="2" fill="${primary}"/>
        <rect x="20" y="12" width="10" height="18" rx="2" fill="${secondary}"/>`;
    case 'lattice':
      return `<circle cx="14" cy="14" r="8" stroke="${primary}" stroke-width="2.4" fill="none"/>
        <circle cx="22" cy="22" r="8" stroke="${secondary}" stroke-width="2.4" fill="none"/>`;
    case 'aperture':
    default:
      return `<path d="M7 10.5C7 8.567 8.567 7 10.5 7H20.5C24.6421 7 28 10.3579 28 14.5V16.5H24.2V14.5C24.2 12.4565 22.5435 10.8 20.5 10.8H10.8V25.2H15.5V29H10.5C8.567 29 7 27.433 7 25.5V10.5Z" fill="${primary}"/>
        <path d="M29 25.5C29 27.433 27.433 29 25.5 29H18.5V25.2H25.2V19.5H19.5C17.0147 19.5 15 17.4853 15 15V13.8H18.8V15C18.8 15.3866 19.1134 15.7 19.5 15.7H25.5C27.433 15.7 29 17.267 29 19.2V25.5Z" fill="${secondary}"/>`;
  }
}

function renderSvgLogoBlock(
  config: CardDesignConfig,
  x: number,
  y: number,
  size: number,
  primary: string,
  secondary: string,
): string {
  if (isSafeRasterDataUrl(config.customLogoDataUrl)) {
    return `<image x="${x}" y="${y}" width="${size}" height="${size}" href="${config.customLogoDataUrl}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  const scale = size / 36;
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(3)})">
    ${getEmblemPaths(config.emblemId, escapeXml(primary), escapeXml(secondary))}
  </g>`;
}

/**
 * Generates a print-ready standalone SVG file for the front of the business card
 * using the selected physical millimeter dimensions, layout, font pairing, and logo.
 */
export function generateFrontCardSvg(
  config: CardDesignConfig,
  palette: ColorPalette,
  dimension: CardDimensionSpec,
): string {
  const W = Math.round(dimension.widthMm * 10);
  const H = Math.round(dimension.heightMm * 10);

  const fontPair =
    FONT_PAIRINGS.find((f) => f.id === config.fontPairingId) ?? FONT_PAIRINGS[0];
  const displayFont = escapeXml(fontPair.displayFamily);
  const bodyFont = escapeXml(fontPair.bodyFamily);

  const {data} = config;
  const fullName = escapeXml(data.fullName || 'Full Name');
  const primaryRole = escapeXml(data.primaryRole);
  const secondaryRole = escapeXml(data.secondaryRole);
  const companyName = escapeXml(data.companyName || 'Company');
  const companyTagline = escapeXml(data.companyTagline);
  const phone = escapeXml(data.phone);
  const email = escapeXml(data.email);
  const location = escapeXml(data.location);
  const website = escapeXml(data.website);

  const safePrimary = sanitizeHexColor(palette.primary, '#1E2D2A');
  const safeSecondary = sanitizeHexColor(palette.secondary, '#5D7D74');
  const safeMuted = sanitizeHexColor(palette.mutedText, '#51605C');
  const safeGradStart = sanitizeHexColor(palette.gradientStart, '#FCFDFC');
  const safeGradEnd = sanitizeHexColor(palette.gradientEnd, '#EDF2EF');
  const safeBorder = sanitizeHexColor(palette.borderColor, '#D6E0DC');

  const bgDef = config.subtleGradient
    ? `<linearGradient id="frontBg" x1="0" y1="0" x2="${W}" y2="${H}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="${safeGradStart}"/>
        <stop offset="100%" stop-color="${safeGradEnd}"/>
      </linearGradient>`
    : `<linearGradient id="frontBg" x1="0" y1="0" x2="${W}" y2="${H}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="${safeGradStart}"/>
        <stop offset="100%" stop-color="${safeGradStart}"/>
      </linearGradient>`;

  const padX = Math.round(W * 0.075);
  const padY = Math.round(H * 0.11);

  let bodyMarkup = '';

  if (config.layoutId === 'centered-editorial') {
    const cx = Math.round(W / 2);
    bodyMarkup = `
      ${renderSvgLogoBlock(config, cx - 18, padY, 36, safePrimary, safeSecondary)}
      <text x="${cx}" y="${padY + 58}" text-anchor="middle" fill="${safePrimary}" font-family="${displayFont}" font-size="22" font-weight="600">${companyName}</text>
      <text x="${cx}" y="${Math.round(H * 0.50)}" text-anchor="middle" fill="${safePrimary}" font-family="${displayFont}" font-size="34" font-weight="600" letter-spacing="-0.6">${fullName}</text>
      <text x="${cx}" y="${Math.round(H * 0.58)}" text-anchor="middle" fill="${safeSecondary}" font-family="${bodyFont}" font-size="18" font-weight="500">${primaryRole}${secondaryRole ? ` · ${secondaryRole}` : ''}</text>
      <line x1="${padX}" y1="${Math.round(H * 0.71)}" x2="${W - padX}" y2="${Math.round(H * 0.71)}" stroke="${safeBorder}" stroke-width="1.4"/>
      <text x="${cx}" y="${Math.round(H * 0.81)}" text-anchor="middle" fill="${safePrimary}" font-family="${bodyFont}" font-size="16">${phone}   ·   ${email}</text>
      <text x="${cx}" y="${Math.round(H * 0.89)}" text-anchor="middle" fill="${safeMuted}" font-family="${bodyFont}" font-size="15">${location}   ·   ${website}</text>
    `;
  } else if (config.layoutId === 'executive-column') {
    const splitX = Math.round(W * 0.48);
    bodyMarkup = `
      ${renderSvgLogoBlock(config, padX, padY, 34, safePrimary, safeSecondary)}
      <text x="${padX + 46}" y="${padY + 23}" fill="${safePrimary}" font-family="${displayFont}" font-size="20" font-weight="600">${companyName}</text>
      <text x="${padX}" y="${Math.round(H * 0.64)}" fill="${safePrimary}" font-family="${displayFont}" font-size="32" font-weight="600" letter-spacing="-0.6">${fullName}</text>
      <text x="${padX}" y="${Math.round(H * 0.73)}" fill="${safeSecondary}" font-family="${bodyFont}" font-size="18" font-weight="500">${primaryRole}</text>
      <text x="${padX}" y="${Math.round(H * 0.81)}" fill="${safeMuted}" font-family="${bodyFont}" font-size="16">${secondaryRole}</text>
      <line x1="${splitX}" y1="${padY}" x2="${splitX}" y2="${H - padY}" stroke="${safeBorder}" stroke-width="1.4"/>
      <text x="${splitX + 28}" y="${Math.round(H * 0.34)}" fill="${safePrimary}" font-family="JetBrains Mono, monospace" font-size="16">${phone}</text>
      <text x="${splitX + 28}" y="${Math.round(H * 0.49)}" fill="${safePrimary}" font-family="${bodyFont}" font-size="16">${email}</text>
      <text x="${splitX + 28}" y="${Math.round(H * 0.64)}" fill="${safeMuted}" font-family="${bodyFont}" font-size="16">${location}</text>
      <text x="${splitX + 28}" y="${Math.round(H * 0.79)}" fill="${safeMuted}" font-family="${bodyFont}" font-size="16">${website}</text>
    `;
  } else if (config.layoutId === 'architectural') {
    bodyMarkup = `
      ${renderSvgLogoBlock(config, padX, padY, 36, safePrimary, safeSecondary)}
      <text x="${padX + 48}" y="${padY + 21}" fill="${safePrimary}" font-family="${displayFont}" font-size="22" font-weight="600">${companyName}</text>
      <text x="${padX + 48}" y="${padY + 41}" fill="${safeMuted}" font-family="${bodyFont}" font-size="13">${companyTagline}</text>
      <line x1="${padX}" y1="${Math.round(H * 0.56)}" x2="${W - padX}" y2="${Math.round(H * 0.56)}" stroke="${safeBorder}" stroke-width="1.4"/>
      <text x="${padX}" y="${Math.round(H * 0.69)}" fill="${safePrimary}" font-family="${displayFont}" font-size="32" font-weight="600" letter-spacing="-0.6">${fullName}</text>
      <text x="${padX}" y="${Math.round(H * 0.78)}" fill="${safeSecondary}" font-family="${bodyFont}" font-size="18" font-weight="500">${primaryRole}</text>
      <text x="${padX}" y="${Math.round(H * 0.86)}" fill="${safeMuted}" font-family="${bodyFont}" font-size="16">${secondaryRole}</text>
      <text x="${W - padX}" y="${Math.round(H * 0.67)}" text-anchor="end" fill="${safePrimary}" font-family="JetBrains Mono, monospace" font-size="15">${phone}</text>
      <text x="${W - padX}" y="${Math.round(H * 0.75)}" text-anchor="end" fill="${safePrimary}" font-family="${bodyFont}" font-size="16">${email}</text>
      <text x="${W - padX}" y="${Math.round(H * 0.83)}" text-anchor="end" fill="${safeMuted}" font-family="${bodyFont}" font-size="15">${location}</text>
      <text x="${W - padX}" y="${Math.round(H * 0.91)}" text-anchor="end" fill="${safeMuted}" font-family="${bodyFont}" font-size="15">${website}</text>
    `;
  } else {
    const col2X = Math.round(W * 0.52);
    const contactY = Math.round(H * 0.68);
    bodyMarkup = `
      <text x="${padX}" y="${padY + 34}" fill="${safePrimary}" font-family="${displayFont}" font-size="34" font-weight="600" letter-spacing="-0.8">${fullName}</text>
      <text x="${padX}" y="${padY + 68}" fill="${safeSecondary}" font-family="${bodyFont}" font-size="19" font-weight="500">${primaryRole}</text>
      <text x="${padX}" y="${padY + 94}" fill="${safeMuted}" font-family="${bodyFont}" font-size="18">${secondaryRole}</text>
      ${renderSvgLogoBlock(config, W - padX - 34, padY, 34, safePrimary, safeSecondary)}
      <text x="${W - padX - 46}" y="${padY + 21}" text-anchor="end" fill="${safePrimary}" font-family="${displayFont}" font-size="22" font-weight="600">${companyName}</text>
      <text x="${W - padX - 46}" y="${padY + 42}" text-anchor="end" fill="${safeMuted}" font-family="${bodyFont}" font-size="13">${companyTagline}</text>
      <line x1="${padX}" y1="${Math.round(H * 0.54)}" x2="${W - padX}" y2="${Math.round(H * 0.54)}" stroke="${safeBorder}" stroke-width="1.4"/>
      <g transform="translate(${padX}, ${contactY})">
        <path d="M16.5 12.69v2.25a1.5 1.5 0 0 1-1.635 1.5 14.84 14.84 0 0 1-6.472-2.303 14.62 14.62 0 0 1-4.5-4.5A14.84 14.84 0 0 1 1.59 3.105 1.5 1.5 0 0 1 3.082 1.5h2.25a1.5 1.5 0 0 1 1.5 1.29c.095.72.27 1.428.525 2.108a1.5 1.5 0 0 1-.338 1.582l-.952.953a12 12 0 0 0 4.5 4.5l.953-.952a1.5 1.5 0 0 1 1.582-.338c.68.255 1.388.43 2.108.525a1.5 1.5 0 0 1 1.29 1.522Z" stroke="${safeSecondary}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <text x="28" y="14" fill="${safePrimary}" font-family="JetBrains Mono, monospace" font-size="16">${phone}</text>
      </g>
      <g transform="translate(${col2X}, ${contactY})">
        <rect x="1.5" y="3" width="15" height="12" rx="2" stroke="${safeSecondary}" stroke-width="1.5" fill="none"/>
        <path d="M2 4.5L9 9.5L16 4.5" stroke="${safeSecondary}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <text x="28" y="14" fill="${safePrimary}" font-family="${bodyFont}" font-size="17">${email}</text>
      </g>
      <g transform="translate(${padX}, ${contactY + 48})">
        <path d="M15 7.5c0 4.5-6 9-6 9s-6-4.5-6-9a6 6 0 0 1 12 0Z" stroke="${safeSecondary}" stroke-width="1.5" fill="none"/>
        <circle cx="9" cy="7.5" r="2" stroke="${safeSecondary}" stroke-width="1.5" fill="none"/>
        <text x="28" y="14" fill="${safeMuted}" font-family="${bodyFont}" font-size="17">${location}</text>
      </g>
      <g transform="translate(${col2X}, ${contactY + 48})">
        <circle cx="9" cy="9" r="7.5" stroke="${safeSecondary}" stroke-width="1.5" fill="none"/>
        <path d="M1.5 9h15M9 1.5a11.5 11.5 0 0 1 3 7.5 11.5 11.5 0 0 1-3 7.5 11.5 11.5 0 0 1-3-7.5 11.5 11.5 0 0 1 3-7.5Z" stroke="${safeSecondary}" stroke-width="1.5" fill="none"/>
        <text x="28" y="14" fill="${safeMuted}" font-family="${bodyFont}" font-size="17">${website}</text>
      </g>
    `;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${dimension.widthMm}mm" height="${dimension.heightMm}mm" viewBox="0 0 ${W} ${H}" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>${bgDef}</defs>
  <rect width="${W}" height="${H}" fill="url(#frontBg)"/>
  <circle cx="${W - 40}" cy="40" r="165" fill="${safeSecondary}" fill-opacity="0.06"/>
  ${bodyMarkup}
</svg>`;
}

/**
 * Generates a print-ready standalone SVG file for the back of the business card
 * at exact physical millimeter dimensions with optional vector QR code.
 */
export function generateBackCardSvg(
  config: CardDesignConfig,
  palette: ColorPalette,
  dimension: CardDimensionSpec,
): string {
  const W = Math.round(dimension.widthMm * 10);
  const H = Math.round(dimension.heightMm * 10);

  const fontPair =
    FONT_PAIRINGS.find((f) => f.id === config.fontPairingId) ?? FONT_PAIRINGS[0];
  const displayFont = escapeXml(fontPair.displayFamily);
  const bodyFont = escapeXml(fontPair.bodyFamily);

  const isInverse = config.backVariant === 'inverse';
  const bgStart = sanitizeHexColor(
    isInverse ? palette.backGradientStart : palette.gradientStart,
    '#1E2D2A',
  );
  const bgEnd = sanitizeHexColor(
    config.subtleGradient
      ? isInverse
        ? palette.backGradientEnd
        : palette.gradientEnd
      : bgStart,
    '#2A3F3A',
  );

  const mainText = sanitizeHexColor(
    isInverse ? palette.backText : palette.primary,
    '#F4F7F5',
  );
  const mutedText = sanitizeHexColor(
    isInverse ? palette.backMutedText : palette.mutedText,
    '#ADC2BB',
  );
  const accentMark = sanitizeHexColor(
    isInverse
      ? palette.isDarkFront
        ? palette.secondary
        : palette.backMutedText
      : palette.secondary,
    '#5D7D74',
  );

  const qrForeground = sanitizeHexColor(
    palette.isDarkFront && isInverse
      ? '#192127'
      : isInverse
        ? palette.backGradientStart
        : palette.primary,
    '#1E2D2A',
  );

  const {data} = config;
  const companyName = escapeXml(data.companyName || 'Company');
  const companyTagline = escapeXml(data.companyTagline);
  const fullName = escapeXml(data.fullName);
  const website = escapeXml(data.website);
  const scanLabel =
    config.qrMode === 'vcard' ? 'Scan to save contact' : 'Scan to open website';

  const shortcuts = (config.linkShortcuts ?? []).filter(
    (s) => s.label.trim().length > 0 && Boolean(sanitizeWebsiteUrl(s.url)),
  );
  const nfc = config.nfcConfig ?? DEFAULT_NFC_CONFIG;
  const showNfcBadge = nfc.enabled && nfc.showBadgeOnBack;
  const nfcInstruction = escapeXml(
    nfc.tapInstruction.trim() || 'Tap phone to save contact',
  );
  const shortcutsSummary = escapeXml(
    shortcuts
      .slice(0, 3)
      .map((s) => s.label)
      .join(' · '),
  );

  const renderSvgNfcIcon = (x: number, y: number, size: number, color: string) => {
    const scale = size / 24;
    const safeCol = escapeXml(color);
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(3)})">
      <rect x="3.5" y="4.5" width="7" height="15" rx="1.8" stroke="${safeCol}" stroke-width="1.7" fill="none"/>
      <path d="M13.5 9.25C14.7 10.6 14.7 13.4 13.5 14.75" stroke="${safeCol}" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M16.5 7C18.7 9.7 18.7 14.3 16.5 17" stroke="${safeCol}" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M19.5 4.8C22.6 8.8 22.6 15.2 19.5 19.2" stroke="${safeCol}" stroke-width="1.7" stroke-linecap="round"/>
    </g>`;
  };

  let qrSection = '';
  if (config.includeQrOnBack) {
    const qrPayload = getQrPayload(data, config.qrMode, shortcuts);
    const {moduleCount, pathData} = buildQrPathData(qrPayload);
    const boxSize = Math.round(Math.min(W, H) * 0.38);
    const qrSize = boxSize - 28;
    const scale = qrSize / moduleCount;
    const boxX = W - Math.round(W * 0.085) - boxSize;
    const boxY = Math.round((H - boxSize) / 2) - 10;

    const safeQrBorder = sanitizeHexColor(palette.borderColor, '#D6E0DC');

    qrSection = `
      <rect x="${boxX}" y="${boxY}" width="${boxSize}" height="${boxSize}" rx="14" fill="#FFFFFF" stroke="${safeQrBorder}" stroke-opacity="0.35"/>
      <g transform="translate(${boxX + 14}, ${boxY + 14}) scale(${scale.toFixed(4)})">
        <path d="${pathData}" fill="${qrForeground}"/>
      </g>
      <text x="${boxX + Math.round(boxSize / 2)}" y="${boxY + boxSize + 26}" text-anchor="middle" fill="${mutedText}" font-family="${bodyFont}" font-size="14" font-weight="500">${scanLabel}</text>
    `;
  }

  const padX = Math.round(W * 0.085);
  const padY = Math.round(H * 0.13);

  const nfcYOffset = shortcuts.length > 0 ? H - padY - 78 : H - padY - 56;
  const nfcQrMarkup = showNfcBadge
    ? `${renderSvgNfcIcon(padX, nfcYOffset - 15, 18, accentMark)}
       <text x="${padX + 24}" y="${nfcYOffset}" fill="${escapeXml(accentMark)}" font-family="${bodyFont}" font-size="14" font-weight="500">${nfcInstruction}</text>`
    : '';
  const shortcutsQrMarkup =
    shortcuts.length > 0
      ? `<text x="${padX}" y="${H - padY - 52}" fill="${escapeXml(mutedText)}" font-family="${bodyFont}" font-size="13">${shortcutsSummary}</text>`
      : '';

  const nfcCenterMarkup = showNfcBadge
    ? `${renderSvgNfcIcon(Math.round(W / 2 - 92), Math.round(H / 2 + 74), 16, accentMark)}
       <text x="${Math.round(W / 2 + 10)}" y="${Math.round(H / 2 + 87)}" text-anchor="middle" fill="${escapeXml(accentMark)}" font-family="${bodyFont}" font-size="14" font-weight="500">${nfcInstruction}</text>`
    : '';
  const shortcutsCenterMarkup =
    shortcuts.length > 0
      ? `<text x="${Math.round(W / 2)}" y="${Math.round(H / 2 + (showNfcBadge ? 112 : 84))}" text-anchor="middle" fill="${escapeXml(mutedText)}" font-family="${bodyFont}" font-size="13">${shortcutsSummary}</text>`
      : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${dimension.widthMm}mm" height="${dimension.heightMm}mm" viewBox="0 0 ${W} ${H}" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="backBg" x1="0" y1="0" x2="${W}" y2="${H}" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="${escapeXml(bgStart)}"/>
      <stop offset="100%" stop-color="${escapeXml(bgEnd)}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#backBg)"/>
  <circle cx="40" cy="${H - 40}" r="175" fill="${escapeXml(accentMark)}" fill-opacity="0.07"/>
  ${
    config.includeQrOnBack
      ? `
    ${renderSvgLogoBlock(config, padX, padY, 48, mainText, accentMark)}
    <text x="${padX + 62}" y="${padY + 26}" fill="${escapeXml(mainText)}" font-family="${displayFont}" font-size="27" font-weight="600">${companyName}</text>
    <text x="${padX + 62}" y="${padY + 50}" fill="${escapeXml(mutedText)}" font-family="${bodyFont}" font-size="15">${companyTagline}</text>
    ${nfcQrMarkup}
    ${shortcutsQrMarkup}
    <text x="${padX}" y="${H - padY - 26}" fill="${escapeXml(mainText)}" font-family="${bodyFont}" font-size="18" font-weight="500">${fullName}</text>
    <text x="${padX}" y="${H - padY}" fill="${escapeXml(mutedText)}" font-family="${bodyFont}" font-size="15">${website}</text>
    ${qrSection}
  `
      : `
    ${renderSvgLogoBlock(config, Math.round(W / 2 - 28), Math.round(H / 2 - 58), 56, mainText, accentMark)}
    <text x="${Math.round(W / 2)}" y="${Math.round(H / 2 + 24)}" text-anchor="middle" fill="${escapeXml(mainText)}" font-family="${displayFont}" font-size="28" font-weight="600">${companyName}</text>
    <text x="${Math.round(W / 2)}" y="${Math.round(H / 2 + 52)}" text-anchor="middle" fill="${escapeXml(mutedText)}" font-family="${bodyFont}" font-size="16">${companyTagline}</text>
    ${nfcCenterMarkup}
    ${shortcutsCenterMarkup}
  `
  }
</svg>`;
}
