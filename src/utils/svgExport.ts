import {DEFAULT_NFC_CONFIG, FONT_PAIRINGS} from '../data/palettes';
import type {
  BrandEmblemId,
  CardDesignConfig,
  CardDimensionSpec,
  ColorPalette,
} from '../types/card';
import {
  getAvatarCornerRadiusRatio,
  normalizeAvatarStyle,
  resolveAvatarBorderColor,
} from './avatarStyle';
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

function renderSvgAvatarBlock(
  config: CardDesignConfig,
  palette: ColorPalette,
  x: number,
  y: number,
  size: number,
  clipId: string,
): {defs: string; markup: string} | null {
  if (!isSafeRasterDataUrl(config.customAvatarDataUrl)) {
    return null;
  }

  const style = normalizeAvatarStyle(config.avatarStyle);
  const borderColor = escapeXml(resolveAvatarBorderColor(style.borderColorMode, palette));
  const gapColor = escapeXml(sanitizeHexColor(palette.gradientStart, '#FCFDFC'));
  const ratio = getAvatarCornerRadiusRatio(style.shape);
  const isCircle = style.shape === 'circle';
  const strokeW = style.borderWidth === 1 ? 2.4 : style.borderWidth === 2 ? 4 : 5.8;

  let imageInset = 0;
  if (style.borderStyle === 'solid') {
    imageInset = strokeW * 0.55;
  } else if (style.borderStyle === 'ring') {
    imageInset = strokeW + 4.5;
  } else if (style.borderStyle === 'double') {
    imageInset = strokeW * 2 + 3.2;
  }

  const imgSize = 100 - imageInset * 2;
  const clipShape = isCircle
    ? `<circle cx="50" cy="50" r="${(imgSize / 2).toFixed(2)}"/>`
    : `<rect x="${imageInset.toFixed(2)}" y="${imageInset.toFixed(2)}" width="${imgSize.toFixed(2)}" height="${imgSize.toFixed(2)}" rx="${(imgSize * ratio).toFixed(2)}"/>`;

  let frame = '';
  if (style.borderStyle === 'solid') {
    const half = strokeW / 2;
    const rectSize = 100 - strokeW;
    frame = isCircle
      ? `<circle cx="50" cy="50" r="${(rectSize / 2).toFixed(2)}" fill="none" stroke="${borderColor}" stroke-width="${strokeW}"/>`
      : `<rect x="${half.toFixed(2)}" y="${half.toFixed(2)}" width="${rectSize.toFixed(2)}" height="${rectSize.toFixed(2)}" rx="${(rectSize * ratio).toFixed(2)}" fill="none" stroke="${borderColor}" stroke-width="${strokeW}"/>`;
  } else if (style.borderStyle === 'ring') {
    const half = strokeW / 2;
    const outerSize = 100 - strokeW;
    const gapHalf = strokeW + 2.2;
    const gapSize = 100 - gapHalf * 2;
    frame = isCircle
      ? `<circle cx="50" cy="50" r="${(gapSize / 2).toFixed(2)}" fill="none" stroke="${gapColor}" stroke-width="4.4"/>
         <circle cx="50" cy="50" r="${(outerSize / 2).toFixed(2)}" fill="none" stroke="${borderColor}" stroke-width="${strokeW}"/>`
      : `<rect x="${gapHalf.toFixed(2)}" y="${gapHalf.toFixed(2)}" width="${gapSize.toFixed(2)}" height="${gapSize.toFixed(2)}" rx="${(gapSize * ratio).toFixed(2)}" fill="none" stroke="${gapColor}" stroke-width="4.4"/>
         <rect x="${half.toFixed(2)}" y="${half.toFixed(2)}" width="${outerSize.toFixed(2)}" height="${outerSize.toFixed(2)}" rx="${(outerSize * ratio).toFixed(2)}" fill="none" stroke="${borderColor}" stroke-width="${strokeW}"/>`;
  } else if (style.borderStyle === 'double') {
    const outerStroke = strokeW * 0.62;
    const innerStroke = strokeW * 0.55;
    const outerHalf = outerStroke / 2;
    const outerSize = 100 - outerStroke;
    const innerInset = outerStroke + 3.8 + innerStroke / 2;
    const innerSize = 100 - innerInset * 2;
    frame = isCircle
      ? `<circle cx="50" cy="50" r="${(outerSize / 2).toFixed(2)}" fill="none" stroke="${borderColor}" stroke-width="${outerStroke.toFixed(2)}"/>
         <circle cx="50" cy="50" r="${(innerSize / 2).toFixed(2)}" fill="none" stroke="${borderColor}" stroke-width="${innerStroke.toFixed(2)}" stroke-opacity="0.82"/>`
      : `<rect x="${outerHalf.toFixed(2)}" y="${outerHalf.toFixed(2)}" width="${outerSize.toFixed(2)}" height="${outerSize.toFixed(2)}" rx="${(outerSize * ratio).toFixed(2)}" fill="none" stroke="${borderColor}" stroke-width="${outerStroke.toFixed(2)}"/>
         <rect x="${innerInset.toFixed(2)}" y="${innerInset.toFixed(2)}" width="${innerSize.toFixed(2)}" height="${innerSize.toFixed(2)}" rx="${(innerSize * ratio).toFixed(2)}" fill="none" stroke="${borderColor}" stroke-width="${innerStroke.toFixed(2)}" stroke-opacity="0.82"/>`;
  }

  const scale = size / 100;
  return {
    defs: `<clipPath id="${escapeXml(clipId)}">${clipShape}</clipPath>`,
    markup: `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">
      <image href="${config.customAvatarDataUrl}" x="${imageInset.toFixed(2)}" y="${imageInset.toFixed(2)}" width="${imgSize.toFixed(2)}" height="${imgSize.toFixed(2)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${escapeXml(clipId)})"/>
      ${frame}
    </g>`,
  };
}

/**
 * Truncates plain text cleanly with an ellipsis before XML escaping so entities are never split.
 */
export function truncateText(value: string, maxChars: number): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxChars) return normalized;
  return `${normalized.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

/**
 * Estimates a safe SVG font size that keeps a string within its horizontal budget.
 */
export function fitFontSize(
  text: string,
  baseSize: number,
  maxWidth: number,
  avgCharWidthRatio = 0.56,
  minScale = 0.7,
): number {
  const length = text.trim().length;
  if (length === 0) return baseSize;
  const estimatedWidth = length * baseSize * avgCharWidthRatio;
  if (estimatedWidth <= maxWidth) return baseSize;
  const scale = Math.max(minScale, maxWidth / estimatedWidth);
  return Math.round(baseSize * scale * 10) / 10;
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
  const isSquare = dimension.id === 'square-modern';

  const fontPair =
    FONT_PAIRINGS.find((f) => f.id === config.fontPairingId) ?? FONT_PAIRINGS[0];
  const displayFont = escapeXml(fontPair.displayFamily);
  const bodyFont = escapeXml(fontPair.bodyFamily);

  const {data} = config;
  const rawFullName = (data.fullName || 'Full Name').trim();
  const rawPrimaryRole = data.primaryRole.trim();
  const rawSecondaryRole = data.secondaryRole.trim();
  const rawCompanyName = (data.companyName || 'Company').trim();
  const rawTagline = data.companyTagline.trim();
  const rawPhone = data.phone.trim();
  const rawEmail = data.email.trim();
  const rawLocation = data.location.trim();
  const rawWebsite = data.website.trim();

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
  const innerW = W - padX * 2;
  const nameCap = isSquare ? 26 : 36;
  const companyCap = isSquare ? 24 : 30;
  const roleCap = isSquare ? 28 : 40;
  const contactCap = isSquare ? 26 : 34;

  let bodyMarkup = '';
  let extraDefs = '';

  if (config.layoutId === 'centered-editorial') {
    const cx = Math.round(W / 2);
    const avatarSize = isSquare ? 94 : 96;
    const avatarBlock = renderSvgAvatarBlock(
      config,
      palette,
      Math.round(cx - avatarSize / 2),
      padY + 78,
      avatarSize,
      'frontAvatarClip',
    );
    if (avatarBlock) extraDefs += avatarBlock.defs;
    const companyText = truncateText(rawCompanyName, companyCap);
    const nameText = truncateText(rawFullName, nameCap);
    const roleCombined = truncateText(
      rawSecondaryRole && rawPrimaryRole
        ? `${rawPrimaryRole} · ${rawSecondaryRole}`
        : rawPrimaryRole || rawSecondaryRole,
      isSquare ? 36 : 54,
    );
    const contactLine1 = truncateText(
      [rawPhone, rawEmail].filter(Boolean).join('   ·   '),
      isSquare ? 38 : 60,
    );
    const contactLine2 = truncateText(
      [rawLocation, rawWebsite].filter(Boolean).join('   ·   '),
      isSquare ? 38 : 60,
    );

    const companySize = fitFontSize(companyText, isSquare ? 20 : 22, innerW);
    const nameSize = fitFontSize(nameText, isSquare ? 30 : 34, innerW);
    const roleSize = fitFontSize(roleCombined, isSquare ? 15 : 18, innerW);
    const line1Size = fitFontSize(contactLine1, isSquare ? 13 : 16, innerW, 0.52);
    const line2Size = fitFontSize(contactLine2, isSquare ? 12.5 : 15, innerW, 0.52);
    const nameY = avatarBlock ? Math.round(H * 0.55) : Math.round(H * 0.5);
    const roleY = avatarBlock ? Math.round(H * 0.63) : Math.round(H * 0.58);

    bodyMarkup = `
      ${renderSvgLogoBlock(config, cx - 18, padY, 36, safePrimary, safeSecondary)}
      <text x="${cx}" y="${padY + 58}" text-anchor="middle" fill="${safePrimary}" font-family="${displayFont}" font-size="${companySize}" font-weight="600">${escapeXml(companyText)}</text>
      ${avatarBlock ? avatarBlock.markup : ''}
      <text x="${cx}" y="${nameY}" text-anchor="middle" fill="${safePrimary}" font-family="${displayFont}" font-size="${nameSize}" font-weight="600" letter-spacing="-0.6">${escapeXml(nameText)}</text>
      <text x="${cx}" y="${roleY}" text-anchor="middle" fill="${safeSecondary}" font-family="${bodyFont}" font-size="${roleSize}" font-weight="500">${escapeXml(roleCombined)}</text>
      <line x1="${padX}" y1="${Math.round(H * 0.71)}" x2="${W - padX}" y2="${Math.round(H * 0.71)}" stroke="${safeBorder}" stroke-width="1.4"/>
      <text x="${cx}" y="${Math.round(H * 0.81)}" text-anchor="middle" fill="${safePrimary}" font-family="${bodyFont}" font-size="${line1Size}">${escapeXml(contactLine1)}</text>
      <text x="${cx}" y="${Math.round(H * 0.89)}" text-anchor="middle" fill="${safeMuted}" font-family="${bodyFont}" font-size="${line2Size}">${escapeXml(contactLine2)}</text>
    `;
  } else if (config.layoutId === 'executive-column') {
    const splitX = Math.round(W * 0.48);
    const leftMaxW = splitX - padX - 20;
    const rightMaxW = W - padX - (splitX + 24);
    const avatarSize = isSquare ? 88 : 96;
    const avatarBlock = renderSvgAvatarBlock(
      config,
      palette,
      padX,
      Math.round(H * 0.35),
      avatarSize,
      'frontAvatarClip',
    );
    if (avatarBlock) extraDefs += avatarBlock.defs;
    const companyText = truncateText(rawCompanyName, isSquare ? 16 : 22);
    const nameText = truncateText(rawFullName, isSquare ? 20 : 28);
    const primaryRoleText = truncateText(rawPrimaryRole, isSquare ? 22 : 30);
    const secondaryRoleText = truncateText(rawSecondaryRole, isSquare ? 22 : 30);
    const phoneText = truncateText(rawPhone, isSquare ? 20 : 28);
    const emailText = truncateText(rawEmail, isSquare ? 22 : 30);
    const locationText = truncateText(rawLocation, isSquare ? 22 : 28);
    const websiteText = truncateText(rawWebsite, isSquare ? 22 : 30);

    bodyMarkup = `
      ${renderSvgLogoBlock(config, padX, padY, 34, safePrimary, safeSecondary)}
      <text x="${padX + 46}" y="${padY + 23}" fill="${safePrimary}" font-family="${displayFont}" font-size="${fitFontSize(companyText, 20, leftMaxW - 46)}" font-weight="600">${escapeXml(companyText)}</text>
      ${avatarBlock ? avatarBlock.markup : ''}
      <text x="${padX}" y="${Math.round(H * 0.64)}" fill="${safePrimary}" font-family="${displayFont}" font-size="${fitFontSize(nameText, isSquare ? 26 : 32, leftMaxW)}" font-weight="600" letter-spacing="-0.6">${escapeXml(nameText)}</text>
      <text x="${padX}" y="${Math.round(H * 0.73)}" fill="${safeSecondary}" font-family="${bodyFont}" font-size="${fitFontSize(primaryRoleText, isSquare ? 15 : 18, leftMaxW)}" font-weight="500">${escapeXml(primaryRoleText)}</text>
      <text x="${padX}" y="${Math.round(H * 0.81)}" fill="${safeMuted}" font-family="${bodyFont}" font-size="${fitFontSize(secondaryRoleText, isSquare ? 14 : 16, leftMaxW)}">${escapeXml(secondaryRoleText)}</text>
      <line x1="${splitX}" y1="${padY}" x2="${splitX}" y2="${H - padY}" stroke="${safeBorder}" stroke-width="1.4"/>
      <text x="${splitX + 24}" y="${Math.round(H * 0.34)}" fill="${safePrimary}" font-family="JetBrains Mono, monospace" font-size="${fitFontSize(phoneText, isSquare ? 12.5 : 15, rightMaxW, 0.6)}">${escapeXml(phoneText)}</text>
      <text x="${splitX + 24}" y="${Math.round(H * 0.49)}" fill="${safePrimary}" font-family="${bodyFont}" font-size="${fitFontSize(emailText, isSquare ? 13 : 16, rightMaxW, 0.52)}">${escapeXml(emailText)}</text>
      <text x="${splitX + 24}" y="${Math.round(H * 0.64)}" fill="${safeMuted}" font-family="${bodyFont}" font-size="${fitFontSize(locationText, isSquare ? 13 : 16, rightMaxW, 0.52)}">${escapeXml(locationText)}</text>
      <text x="${splitX + 24}" y="${Math.round(H * 0.79)}" fill="${safeMuted}" font-family="${bodyFont}" font-size="${fitFontSize(websiteText, isSquare ? 13 : 16, rightMaxW, 0.52)}">${escapeXml(websiteText)}</text>
    `;
  } else if (config.layoutId === 'architectural') {
    const avatarSize = isSquare ? 94 : 104;
    const avatarBlock = renderSvgAvatarBlock(
      config,
      palette,
      padX,
      Math.round(H * 0.625),
      avatarSize,
      'frontAvatarClip',
    );
    if (avatarBlock) extraDefs += avatarBlock.defs;
    const leftTextX = avatarBlock ? padX + avatarSize + 20 : padX;
    const leftMaxW = Math.round(innerW * 0.52) - (avatarBlock ? avatarSize + 20 : 0);
    const rightMaxW = Math.round(innerW * 0.45);
    const companyText = truncateText(rawCompanyName, companyCap);
    const taglineText = truncateText(rawTagline, isSquare ? 32 : 48);
    const nameText = truncateText(rawFullName, isSquare ? 22 : 30);
    const primaryRoleText = truncateText(rawPrimaryRole, isSquare ? 24 : 34);
    const secondaryRoleText = truncateText(rawSecondaryRole, isSquare ? 24 : 34);
    const phoneText = truncateText(rawPhone, isSquare ? 20 : 28);
    const emailText = truncateText(rawEmail, isSquare ? 22 : 30);
    const locationText = truncateText(rawLocation, isSquare ? 22 : 28);
    const websiteText = truncateText(rawWebsite, isSquare ? 22 : 30);

    bodyMarkup = `
      ${renderSvgLogoBlock(config, padX, padY, 36, safePrimary, safeSecondary)}
      <text x="${padX + 48}" y="${padY + 21}" fill="${safePrimary}" font-family="${displayFont}" font-size="${fitFontSize(companyText, 22, innerW - 48)}" font-weight="600">${escapeXml(companyText)}</text>
      <text x="${padX + 48}" y="${padY + 41}" fill="${safeMuted}" font-family="${bodyFont}" font-size="${fitFontSize(taglineText, 13, innerW - 48, 0.5)}">${escapeXml(taglineText)}</text>
      <line x1="${padX}" y1="${Math.round(H * 0.56)}" x2="${W - padX}" y2="${Math.round(H * 0.56)}" stroke="${safeBorder}" stroke-width="1.4"/>
      ${avatarBlock ? avatarBlock.markup : ''}
      <text x="${leftTextX}" y="${Math.round(H * 0.69)}" fill="${safePrimary}" font-family="${displayFont}" font-size="${fitFontSize(nameText, isSquare ? 26 : 32, leftMaxW)}" font-weight="600" letter-spacing="-0.6">${escapeXml(nameText)}</text>
      <text x="${leftTextX}" y="${Math.round(H * 0.78)}" fill="${safeSecondary}" font-family="${bodyFont}" font-size="${fitFontSize(primaryRoleText, isSquare ? 15 : 18, leftMaxW)}" font-weight="500">${escapeXml(primaryRoleText)}</text>
      <text x="${leftTextX}" y="${Math.round(H * 0.86)}" fill="${safeMuted}" font-family="${bodyFont}" font-size="${fitFontSize(secondaryRoleText, isSquare ? 14 : 16, leftMaxW)}">${escapeXml(secondaryRoleText)}</text>
      <text x="${W - padX}" y="${Math.round(H * 0.67)}" text-anchor="end" fill="${safePrimary}" font-family="JetBrains Mono, monospace" font-size="${fitFontSize(phoneText, isSquare ? 12 : 15, rightMaxW, 0.6)}">${escapeXml(phoneText)}</text>
      <text x="${W - padX}" y="${Math.round(H * 0.75)}" text-anchor="end" fill="${safePrimary}" font-family="${bodyFont}" font-size="${fitFontSize(emailText, isSquare ? 12.5 : 15.5, rightMaxW, 0.52)}">${escapeXml(emailText)}</text>
      <text x="${W - padX}" y="${Math.round(H * 0.83)}" text-anchor="end" fill="${safeMuted}" font-family="${bodyFont}" font-size="${fitFontSize(locationText, isSquare ? 12.5 : 15, rightMaxW, 0.52)}">${escapeXml(locationText)}</text>
      <text x="${W - padX}" y="${Math.round(H * 0.91)}" text-anchor="end" fill="${safeMuted}" font-family="${bodyFont}" font-size="${fitFontSize(websiteText, isSquare ? 12.5 : 15, rightMaxW, 0.52)}">${escapeXml(websiteText)}</text>
    `;
  } else {
    const col2X = Math.round(W * 0.52);
    const contactY = Math.round(H * 0.68);
    const avatarSize = isSquare ? 96 : 108;
    const avatarBlock = renderSvgAvatarBlock(
      config,
      palette,
      padX,
      padY,
      avatarSize,
      'frontAvatarClip',
    );
    if (avatarBlock) extraDefs += avatarBlock.defs;
    const identityX = avatarBlock ? padX + avatarSize + 22 : padX;
    const identityMaxW = Math.round(innerW * 0.56) - (avatarBlock ? avatarSize + 22 : 0);
    const companyMaxW = Math.round(innerW * 0.36);
    const contactMaxW = Math.round(W * 0.44 - padX - 24);
    const nameText = truncateText(rawFullName, isSquare ? 22 : 30);
    const primaryRoleText = truncateText(rawPrimaryRole, roleCap);
    const secondaryRoleText = truncateText(rawSecondaryRole, roleCap);
    const companyText = truncateText(rawCompanyName, isSquare ? 16 : 22);
    const taglineText = truncateText(rawTagline, isSquare ? 24 : 34);
    const phoneText = truncateText(rawPhone, contactCap);
    const emailText = truncateText(rawEmail, contactCap);
    const locationText = truncateText(rawLocation, contactCap);
    const websiteText = truncateText(rawWebsite, contactCap);

    bodyMarkup = `
      ${avatarBlock ? avatarBlock.markup : ''}
      <text x="${identityX}" y="${padY + 34}" fill="${safePrimary}" font-family="${displayFont}" font-size="${fitFontSize(nameText, isSquare ? 27 : 34, identityMaxW)}" font-weight="600" letter-spacing="-0.8">${escapeXml(nameText)}</text>
      <text x="${identityX}" y="${padY + 68}" fill="${safeSecondary}" font-family="${bodyFont}" font-size="${fitFontSize(primaryRoleText, isSquare ? 15.5 : 19, identityMaxW)}" font-weight="500">${escapeXml(primaryRoleText)}</text>
      <text x="${identityX}" y="${padY + 94}" fill="${safeMuted}" font-family="${bodyFont}" font-size="${fitFontSize(secondaryRoleText, isSquare ? 14.5 : 18, identityMaxW)}">${escapeXml(secondaryRoleText)}</text>
      ${renderSvgLogoBlock(config, W - padX - 34, padY, 34, safePrimary, safeSecondary)}
      <text x="${W - padX - 46}" y="${padY + 21}" text-anchor="end" fill="${safePrimary}" font-family="${displayFont}" font-size="${fitFontSize(companyText, isSquare ? 17 : 22, companyMaxW)}" font-weight="600">${escapeXml(companyText)}</text>
      <text x="${W - padX - 46}" y="${padY + 42}" text-anchor="end" fill="${safeMuted}" font-family="${bodyFont}" font-size="${fitFontSize(taglineText, isSquare ? 11 : 13, companyMaxW, 0.5)}">${escapeXml(taglineText)}</text>
      <line x1="${padX}" y1="${Math.round(H * 0.54)}" x2="${W - padX}" y2="${Math.round(H * 0.54)}" stroke="${safeBorder}" stroke-width="1.4"/>
      <g transform="translate(${padX}, ${contactY})">
        <path d="M16.5 12.69v2.25a1.5 1.5 0 0 1-1.635 1.5 14.84 14.84 0 0 1-6.472-2.303 14.62 14.62 0 0 1-4.5-4.5A14.84 14.84 0 0 1 1.59 3.105 1.5 1.5 0 0 1 3.082 1.5h2.25a1.5 1.5 0 0 1 1.5 1.29c.095.72.27 1.428.525 2.108a1.5 1.5 0 0 1-.338 1.582l-.952.953a12 12 0 0 0 4.5 4.5l.953-.952a1.5 1.5 0 0 1 1.582-.338c.68.255 1.388.43 2.108.525a1.5 1.5 0 0 1 1.29 1.522Z" stroke="${safeSecondary}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <text x="28" y="14" fill="${safePrimary}" font-family="JetBrains Mono, monospace" font-size="${fitFontSize(phoneText, isSquare ? 12 : 15.5, contactMaxW, 0.6)}">${escapeXml(phoneText)}</text>
      </g>
      <g transform="translate(${col2X}, ${contactY})">
        <rect x="1.5" y="3" width="15" height="12" rx="2" stroke="${safeSecondary}" stroke-width="1.5" fill="none"/>
        <path d="M2 4.5L9 9.5L16 4.5" stroke="${safeSecondary}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        <text x="28" y="14" fill="${safePrimary}" font-family="${bodyFont}" font-size="${fitFontSize(emailText, isSquare ? 12.5 : 16.5, contactMaxW, 0.52)}">${escapeXml(emailText)}</text>
      </g>
      <g transform="translate(${padX}, ${contactY + 48})">
        <path d="M15 7.5c0 4.5-6 9-6 9s-6-4.5-6-9a6 6 0 0 1 12 0Z" stroke="${safeSecondary}" stroke-width="1.5" fill="none"/>
        <circle cx="9" cy="7.5" r="2" stroke="${safeSecondary}" stroke-width="1.5" fill="none"/>
        <text x="28" y="14" fill="${safeMuted}" font-family="${bodyFont}" font-size="${fitFontSize(locationText, isSquare ? 12.5 : 16.5, contactMaxW, 0.52)}">${escapeXml(locationText)}</text>
      </g>
      <g transform="translate(${col2X}, ${contactY + 48})">
        <circle cx="9" cy="9" r="7.5" stroke="${safeSecondary}" stroke-width="1.5" fill="none"/>
        <path d="M1.5 9h15M9 1.5a11.5 11.5 0 0 1 3 7.5 11.5 11.5 0 0 1-3 7.5 11.5 11.5 0 0 1-3-7.5 11.5 11.5 0 0 1 3-7.5Z" stroke="${safeSecondary}" stroke-width="1.5" fill="none"/>
        <text x="28" y="14" fill="${safeMuted}" font-family="${bodyFont}" font-size="${fitFontSize(websiteText, isSquare ? 12.5 : 16.5, contactMaxW, 0.52)}">${escapeXml(websiteText)}</text>
      </g>
    `;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${dimension.widthMm}mm" height="${dimension.heightMm}mm" viewBox="0 0 ${W} ${H}" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>${bgDef}${extraDefs}</defs>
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
  const isSquare = dimension.id === 'square-modern';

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
  const rawCompanyName = (data.companyName || 'Company').trim();
  const rawTagline = data.companyTagline.trim();
  const rawFullName = data.fullName.trim();
  const rawWebsite = data.website.trim();
  const scanLabel =
    config.qrMode === 'vcard' ? 'Scan to save contact' : 'Scan to open website';

  const shortcuts = (config.linkShortcuts ?? []).filter(
    (s) => s.label.trim().length > 0 && Boolean(sanitizeWebsiteUrl(s.url)),
  );
  const nfc = config.nfcConfig ?? DEFAULT_NFC_CONFIG;
  const showNfcBadge = nfc.enabled && nfc.showBadgeOnBack;
  const nfcInstructionText = truncateText(
    nfc.tapInstruction.trim() || 'Tap phone to save contact',
    isSquare ? 26 : 36,
  );
  const shortcutsSummaryText = truncateText(
    shortcuts
      .slice(0, 3)
      .map((s) => s.label)
      .join(' · '),
    isSquare ? 28 : 42,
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

  const padX = Math.round(W * 0.085);
  const padY = Math.round(H * 0.13);
  const boxSize = Math.round(Math.min(W, H) * (isSquare ? 0.34 : 0.38));
  const boxX = W - padX - boxSize;
  const leftBudget = config.includeQrOnBack ? Math.max(180, boxX - padX - 24) : W - padX * 2;

  let qrSection = '';
  if (config.includeQrOnBack) {
    const qrPayload = getQrPayload(data, config.qrMode, shortcuts);
    const {moduleCount, pathData} = buildQrPathData(qrPayload);
    const qrSize = boxSize - 28;
    const scale = qrSize / moduleCount;
    const boxY = Math.round((H - boxSize) / 2) - 10;
    const safeQrBorder = sanitizeHexColor(palette.borderColor, '#D6E0DC');

    qrSection = `
      <rect x="${boxX}" y="${boxY}" width="${boxSize}" height="${boxSize}" rx="14" fill="#FFFFFF" stroke="${safeQrBorder}" stroke-opacity="0.35"/>
      <g transform="translate(${boxX + 14}, ${boxY + 14}) scale(${scale.toFixed(4)})">
        <path d="${pathData}" fill="${qrForeground}"/>
      </g>
      <text x="${boxX + Math.round(boxSize / 2)}" y="${boxY + boxSize + 26}" text-anchor="middle" fill="${mutedText}" font-family="${bodyFont}" font-size="${fitFontSize(scanLabel, 14, boxSize + 20, 0.52)}" font-weight="500">${scanLabel}</text>
    `;
  }

  const companyText = truncateText(rawCompanyName, isSquare ? 18 : 26);
  const taglineText = truncateText(rawTagline, isSquare ? 24 : 38);
  const fullNameText = truncateText(rawFullName, isSquare ? 22 : 30);
  const websiteText = truncateText(rawWebsite, isSquare ? 24 : 34);

  const nfcYOffset = shortcuts.length > 0 ? H - padY - 78 : H - padY - 56;
  const nfcQrMarkup = showNfcBadge
    ? `${renderSvgNfcIcon(padX, nfcYOffset - 15, 18, accentMark)}
       <text x="${padX + 24}" y="${nfcYOffset}" fill="${escapeXml(accentMark)}" font-family="${bodyFont}" font-size="${fitFontSize(nfcInstructionText, 14, leftBudget - 24, 0.52)}" font-weight="500">${escapeXml(nfcInstructionText)}</text>`
    : '';
  const shortcutsQrMarkup =
    shortcuts.length > 0
      ? `<text x="${padX}" y="${H - padY - 52}" fill="${escapeXml(mutedText)}" font-family="${bodyFont}" font-size="${fitFontSize(shortcutsSummaryText, 13, leftBudget, 0.52)}">${escapeXml(shortcutsSummaryText)}</text>`
      : '';

  const nfcCenterMarkup = showNfcBadge
    ? `${renderSvgNfcIcon(Math.round(W / 2 - 96), Math.round(H / 2 + 74), 16, accentMark)}
       <text x="${Math.round(W / 2 + 10)}" y="${Math.round(H / 2 + 87)}" text-anchor="middle" fill="${escapeXml(accentMark)}" font-family="${bodyFont}" font-size="${fitFontSize(nfcInstructionText, 14, W - padX * 2 - 32, 0.52)}" font-weight="500">${escapeXml(nfcInstructionText)}</text>`
    : '';
  const shortcutsCenterMarkup =
    shortcuts.length > 0
      ? `<text x="${Math.round(W / 2)}" y="${Math.round(H / 2 + (showNfcBadge ? 112 : 84))}" text-anchor="middle" fill="${escapeXml(mutedText)}" font-family="${bodyFont}" font-size="${fitFontSize(shortcutsSummaryText, 13, W - padX * 2, 0.52)}">${escapeXml(shortcutsSummaryText)}</text>`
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
    <text x="${padX + 62}" y="${padY + 26}" fill="${escapeXml(mainText)}" font-family="${displayFont}" font-size="${fitFontSize(companyText, isSquare ? 22 : 27, leftBudget - 62)}" font-weight="600">${escapeXml(companyText)}</text>
    <text x="${padX + 62}" y="${padY + 50}" fill="${escapeXml(mutedText)}" font-family="${bodyFont}" font-size="${fitFontSize(taglineText, 15, leftBudget - 62, 0.52)}">${escapeXml(taglineText)}</text>
    ${nfcQrMarkup}
    ${shortcutsQrMarkup}
    <text x="${padX}" y="${H - padY - 26}" fill="${escapeXml(mainText)}" font-family="${bodyFont}" font-size="${fitFontSize(fullNameText, 18, leftBudget)}" font-weight="500">${escapeXml(fullNameText)}</text>
    <text x="${padX}" y="${H - padY}" fill="${escapeXml(mutedText)}" font-family="${bodyFont}" font-size="${fitFontSize(websiteText, 15, leftBudget, 0.52)}">${escapeXml(websiteText)}</text>
    ${qrSection}
  `
      : `
    ${renderSvgLogoBlock(config, Math.round(W / 2 - 28), Math.round(H / 2 - 58), 56, mainText, accentMark)}
    <text x="${Math.round(W / 2)}" y="${Math.round(H / 2 + 24)}" text-anchor="middle" fill="${escapeXml(mainText)}" font-family="${displayFont}" font-size="${fitFontSize(companyText, 28, W - padX * 2)}" font-weight="600">${escapeXml(companyText)}</text>
    <text x="${Math.round(W / 2)}" y="${Math.round(H / 2 + 52)}" text-anchor="middle" fill="${escapeXml(mutedText)}" font-family="${bodyFont}" font-size="${fitFontSize(taglineText, 16, W - padX * 2, 0.52)}">${escapeXml(taglineText)}</text>
    ${nfcCenterMarkup}
    ${shortcutsCenterMarkup}
  `
  }
</svg>`;
}
