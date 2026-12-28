import {buildQrPathData} from '../components/QrCodeMatrix';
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
  isSafeRasterDataUrl,
  sanitizeHexColor,
  sanitizeWebsiteUrl,
} from './sanitization';
import {getQrPayload} from './vcard';

/**
 * Ensures selected Google Fonts are loaded before rendering high-DPI PNG canvas exports.
 */
async function ensureCardFontsLoaded(config: CardDesignConfig): Promise<{
  displayFamily: string;
  bodyFamily: string;
}> {
  const fontPair =
    FONT_PAIRINGS.find((f) => f.id === config.fontPairingId) ?? FONT_PAIRINGS[0];

  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await Promise.allSettled([
        document.fonts.load(`600 32px ${fontPair.displayFamily}`),
        document.fonts.load(`500 18px ${fontPair.bodyFamily}`),
        document.fonts.load(`400 16px ${fontPair.bodyFamily}`),
        document.fonts.load('400 16px "JetBrains Mono", monospace'),
      ]);
      await document.fonts.ready;
    } catch {
      // Fallback gracefully if Font Loading API rejects in restricted browsers
    }
  }

  return {
    displayFamily: fontPair.displayFamily,
    bodyFamily: fontPair.bodyFamily,
  };
}

function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  options: {
    family: string;
    weight: number;
    baseSize: number;
    color: string;
    maxWidth: number;
    align?: CanvasTextAlign;
  },
): void {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (!trimmed) return;

  ctx.save();
  ctx.textAlign = options.align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = options.color;

  let fontSize = options.baseSize;
  ctx.font = `${options.weight} ${fontSize}px ${options.family}`;
  let measured = ctx.measureText(trimmed).width;
  if (measured > options.maxWidth && options.maxWidth > 0) {
    const scale = Math.max(0.7, options.maxWidth / measured);
    fontSize = Math.round(options.baseSize * scale * 10) / 10;
    ctx.font = `${options.weight} ${fontSize}px ${options.family}`;
    measured = ctx.measureText(trimmed).width;
  }

  let output = trimmed;
  if (measured > options.maxWidth && output.length > 1) {
    while (output.length > 1 && ctx.measureText(`${output}…`).width > options.maxWidth) {
      output = output.slice(0, -1).trimEnd();
    }
    output = `${output}…`;
  }

  ctx.fillText(output, x, y);
  ctx.restore();
}

function drawVectorEmblem(
  ctx: CanvasRenderingContext2D,
  emblemId: BrandEmblemId,
  x: number,
  y: number,
  size: number,
  primary: string,
  secondary: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  const scale = size / 36;
  ctx.scale(scale, scale);

  if (emblemId === 'prism') {
    ctx.beginPath();
    ctx.moveTo(18, 4);
    ctx.lineTo(32, 28);
    ctx.lineTo(4, 28);
    ctx.closePath();
    ctx.fillStyle = primary;
    ctx.globalAlpha = 0.16;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(18, 12);
    ctx.lineTo(26, 28);
    ctx.lineTo(10, 28);
    ctx.closePath();
    ctx.fillStyle = secondary;
    ctx.fill();
  } else if (emblemId === 'monolith') {
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.roundRect(6, 6, 10, 24, 2);
    ctx.fill();
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.roundRect(20, 12, 10, 18, 2);
    ctx.fill();
  } else if (emblemId === 'lattice') {
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = primary;
    ctx.beginPath();
    ctx.arc(14, 14, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = secondary;
    ctx.beginPath();
    ctx.arc(22, 22, 8, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = primary;
    ctx.fill(
      new Path2D(
        'M7 10.5C7 8.567 8.567 7 10.5 7H20.5C24.6421 7 28 10.3579 28 14.5V16.5H24.2V14.5C24.2 12.4565 22.5435 10.8 20.5 10.8H10.8V25.2H15.5V29H10.5C8.567 29 7 27.433 7 25.5V10.5Z',
      ),
    );
    ctx.fillStyle = secondary;
    ctx.fill(
      new Path2D(
        'M29 25.5C29 27.433 27.433 29 25.5 29H18.5V25.2H25.2V19.5H19.5C17.0147 19.5 15 17.4853 15 15V13.8H18.8V15C18.8 15.3866 19.1134 15.7 19.5 15.7H25.5C27.433 15.7 29 17.267 29 19.2V25.5Z',
      ),
    );
  }

  ctx.restore();
}

async function drawLogoOrEmblem(
  ctx: CanvasRenderingContext2D,
  config: CardDesignConfig,
  x: number,
  y: number,
  size: number,
  primary: string,
  secondary: string,
): Promise<void> {
  if (isSafeRasterDataUrl(config.customLogoDataUrl)) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Logo decode failed'));
        image.src = config.customLogoDataUrl as string;
      });
      const ratio = Math.min(size / img.naturalWidth, size / img.naturalHeight);
      const drawW = img.naturalWidth * ratio;
      const drawH = img.naturalHeight * ratio;
      ctx.drawImage(img, x + (size - drawW) / 2, y + (size - drawH) / 2, drawW, drawH);
      return;
    } catch {
      // Fall back to vector emblem if logo decoding fails
    }
  }
  drawVectorEmblem(ctx, config.emblemId, x, y, size, primary, secondary);
}

function traceAvatarShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  ratio: number,
): void {
  ctx.beginPath();
  if (ratio >= 0.49) {
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  } else {
    ctx.roundRect(x, y, size, size, size * ratio);
  }
}

async function drawCardAvatar(
  ctx: CanvasRenderingContext2D,
  config: CardDesignConfig,
  palette: ColorPalette,
  x: number,
  y: number,
  size: number,
): Promise<boolean> {
  if (!isSafeRasterDataUrl(config.customAvatarDataUrl)) {
    return false;
  }

  let img: HTMLImageElement;
  try {
    img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Avatar decode failed'));
      image.src = config.customAvatarDataUrl as string;
    });
  } catch {
    return false;
  }

  const style = normalizeAvatarStyle(config.avatarStyle);
  const borderColor = resolveAvatarBorderColor(style.borderColorMode, palette);
  const gapColor = sanitizeHexColor(palette.gradientStart, '#FCFDFC');
  const ratio = getAvatarCornerRadiusRatio(style.shape);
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
  const scale = size / 100;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Clip and draw image with cover fit matching preserveAspectRatio="xMidYMid slice"
  ctx.save();
  traceAvatarShape(ctx, imageInset, imageInset, imgSize, ratio);
  ctx.clip();
  const natW = img.naturalWidth || 1;
  const natH = img.naturalHeight || 1;
  const side = Math.min(natW, natH);
  const srcX = (natW - side) / 2;
  const srcY = (natH - side) / 2;
  ctx.drawImage(img, srcX, srcY, side, side, imageInset, imageInset, imgSize, imgSize);
  ctx.restore();

  if (style.borderStyle === 'solid') {
    const half = strokeW / 2;
    traceAvatarShape(ctx, half, half, 100 - strokeW, ratio);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = strokeW;
    ctx.stroke();
  } else if (style.borderStyle === 'ring') {
    const gapHalf = strokeW + 2.2;
    traceAvatarShape(ctx, gapHalf, gapHalf, 100 - gapHalf * 2, ratio);
    ctx.strokeStyle = gapColor;
    ctx.lineWidth = 4.4;
    ctx.stroke();

    const half = strokeW / 2;
    traceAvatarShape(ctx, half, half, 100 - strokeW, ratio);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = strokeW;
    ctx.stroke();
  } else if (style.borderStyle === 'double') {
    const outerStroke = strokeW * 0.62;
    const innerStroke = strokeW * 0.55;
    const outerHalf = outerStroke / 2;
    traceAvatarShape(ctx, outerHalf, outerHalf, 100 - outerStroke, ratio);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = outerStroke;
    ctx.stroke();

    const innerInset = outerStroke + 3.8 + innerStroke / 2;
    ctx.save();
    ctx.globalAlpha = 0.82;
    traceAvatarShape(ctx, innerInset, innerInset, 100 - innerInset * 2, ratio);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = innerStroke;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  return true;
}

function drawNfcGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.roundRect(3.5, 4.5, 7, 15, 1.8);
  ctx.stroke();
  ctx.stroke(new Path2D('M13.5 9.25C14.7 10.6 14.7 13.4 13.5 14.75'));
  ctx.stroke(new Path2D('M16.5 7C18.7 9.7 18.7 14.3 16.5 17'));
  ctx.stroke(new Path2D('M19.5 4.8C22.6 8.8 22.6 15.2 19.5 19.2'));
  ctx.restore();
}

function drawContactIcon(
  ctx: CanvasRenderingContext2D,
  kind: 'phone' | 'email' | 'location' | 'website',
  x: number,
  y: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'phone') {
    ctx.stroke(
      new Path2D(
        'M16.5 12.69v2.25a1.5 1.5 0 0 1-1.635 1.5 14.84 14.84 0 0 1-6.472-2.303 14.62 14.62 0 0 1-4.5-4.5A14.84 14.84 0 0 1 1.59 3.105 1.5 1.5 0 0 1 3.082 1.5h2.25a1.5 1.5 0 0 1 1.5 1.29c.095.72.27 1.428.525 2.108a1.5 1.5 0 0 1-.338 1.582l-.952.953a12 12 0 0 0 4.5 4.5l.953-.952a1.5 1.5 0 0 1 1.582-.338c.68.255 1.388.43 2.108.525a1.5 1.5 0 0 1 1.29 1.522Z',
      ),
    );
  } else if (kind === 'email') {
    ctx.beginPath();
    ctx.roundRect(1.5, 3, 15, 12, 2);
    ctx.stroke();
    ctx.stroke(new Path2D('M2 4.5L9 9.5L16 4.5'));
  } else if (kind === 'location') {
    ctx.stroke(new Path2D('M15 7.5c0 4.5-6 9-6 9s-6-4.5-6-9a6 6 0 0 1 12 0Z'));
    ctx.beginPath();
    ctx.arc(9, 7.5, 2, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(9, 9, 7.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.stroke(
      new Path2D(
        'M1.5 9h15M9 1.5a11.5 11.5 0 0 1 3 7.5 11.5 11.5 0 0 1-3 7.5 11.5 11.5 0 0 1-3-7.5 11.5 11.5 0 0 1 3-7.5Z',
      ),
    );
  }

  ctx.restore();
}

function finalizeCanvasPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode PNG output.'));
          return;
        }
        resolve(blob);
      },
      'image/png',
      1,
    );
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const pngUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = pngUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(pngUrl);
}

/**
 * Renders the front of the business card directly on an HTML5 Canvas at true 300 DPI
 * after waiting for Google Fonts to load, preventing system-font fallbacks on export.
 */
export async function renderCardFrontToPngBlob(
  config: CardDesignConfig,
  palette: ColorPalette,
  dimension: CardDimensionSpec,
  dpi = 300,
): Promise<Blob> {
  const {displayFamily, bodyFamily} = await ensureCardFontsLoaded(config);
  const W = Math.round(dimension.widthMm * 10);
  const H = Math.round(dimension.heightMm * 10);
  const pxWidth = Math.round((dimension.widthMm / 25.4) * dpi);
  const pxHeight = Math.round((dimension.heightMm / 25.4) * dpi);
  const isSquare = dimension.id === 'square-modern';

  const canvas = document.createElement('canvas');
  canvas.width = pxWidth;
  canvas.height = pxHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable.');
  }

  ctx.scale(pxWidth / W, pxHeight / H);

  const safePrimary = sanitizeHexColor(palette.primary, '#1E2D2A');
  const safeSecondary = sanitizeHexColor(palette.secondary, '#5D7D74');
  const safeMuted = sanitizeHexColor(palette.mutedText, '#51605C');
  const safeGradStart = sanitizeHexColor(palette.gradientStart, '#FCFDFC');
  const safeGradEnd = sanitizeHexColor(palette.gradientEnd, '#EDF2EF');
  const safeBorder = sanitizeHexColor(palette.borderColor, '#D6E0DC');

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, safeGradStart);
  grad.addColorStop(1, config.subtleGradient ? safeGradEnd : safeGradStart);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.fillStyle = safeSecondary;
  ctx.globalAlpha = 0.06;
  ctx.beginPath();
  ctx.arc(W - 40, 40, 165, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const padX = Math.round(W * 0.075);
  const padY = Math.round(H * 0.11);
  const innerW = W - padX * 2;
  const {data} = config;
  const fullName = data.fullName || 'Full Name';
  const companyName = data.companyName || 'Company';

  if (config.layoutId === 'centered-editorial') {
    const cx = Math.round(W / 2);
    await drawLogoOrEmblem(ctx, config, cx - 18, padY, 36, safePrimary, safeSecondary);
    drawFittedText(ctx, companyName, cx, padY + 58, {
      family: displayFamily,
      weight: 600,
      baseSize: isSquare ? 20 : 22,
      color: safePrimary,
      maxWidth: innerW,
      align: 'center',
    });
    const avatarSize = isSquare ? 94 : 96;
    const drewAvatar = await drawCardAvatar(
      ctx,
      config,
      palette,
      Math.round(cx - avatarSize / 2),
      padY + 78,
      avatarSize,
    );
    drawFittedText(ctx, fullName, cx, Math.round(H * (drewAvatar ? 0.55 : 0.5)), {
      family: displayFamily,
      weight: 600,
      baseSize: isSquare ? 30 : 34,
      color: safePrimary,
      maxWidth: innerW,
      align: 'center',
    });
    drawFittedText(
      ctx,
      [data.primaryRole, data.secondaryRole].filter(Boolean).join(' · '),
      cx,
      Math.round(H * (drewAvatar ? 0.63 : 0.58)),
      {
        family: bodyFamily,
        weight: 500,
        baseSize: isSquare ? 15 : 18,
        color: safeSecondary,
        maxWidth: innerW,
        align: 'center',
      },
    );
    ctx.strokeStyle = safeBorder;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padX, Math.round(H * 0.71));
    ctx.lineTo(W - padX, Math.round(H * 0.71));
    ctx.stroke();
    drawFittedText(
      ctx,
      [data.phone, data.email].filter(Boolean).join('   ·   '),
      cx,
      Math.round(H * 0.81),
      {
        family: bodyFamily,
        weight: 400,
        baseSize: isSquare ? 13 : 16,
        color: safePrimary,
        maxWidth: innerW,
        align: 'center',
      },
    );
    drawFittedText(
      ctx,
      [data.location, data.website].filter(Boolean).join('   ·   '),
      cx,
      Math.round(H * 0.89),
      {
        family: bodyFamily,
        weight: 400,
        baseSize: isSquare ? 12.5 : 15,
        color: safeMuted,
        maxWidth: innerW,
        align: 'center',
      },
    );
  } else if (config.layoutId === 'executive-column') {
    const splitX = Math.round(W * 0.48);
    const leftMaxW = splitX - padX - 20;
    const rightMaxW = W - padX - (splitX + 24);
    await drawLogoOrEmblem(ctx, config, padX, padY, 34, safePrimary, safeSecondary);
    drawFittedText(ctx, companyName, padX + 46, padY + 23, {
      family: displayFamily,
      weight: 600,
      baseSize: 20,
      color: safePrimary,
      maxWidth: leftMaxW - 46,
    });
    await drawCardAvatar(ctx, config, palette, padX, Math.round(H * 0.35), isSquare ? 88 : 96);
    drawFittedText(ctx, fullName, padX, Math.round(H * 0.64), {
      family: displayFamily,
      weight: 600,
      baseSize: isSquare ? 26 : 32,
      color: safePrimary,
      maxWidth: leftMaxW,
    });
    drawFittedText(ctx, data.primaryRole, padX, Math.round(H * 0.73), {
      family: bodyFamily,
      weight: 500,
      baseSize: isSquare ? 15 : 18,
      color: safeSecondary,
      maxWidth: leftMaxW,
    });
    drawFittedText(ctx, data.secondaryRole, padX, Math.round(H * 0.81), {
      family: bodyFamily,
      weight: 400,
      baseSize: isSquare ? 14 : 16,
      color: safeMuted,
      maxWidth: leftMaxW,
    });
    ctx.strokeStyle = safeBorder;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(splitX, padY);
    ctx.lineTo(splitX, H - padY);
    ctx.stroke();
    drawFittedText(ctx, data.phone, splitX + 24, Math.round(H * 0.34), {
      family: '"JetBrains Mono", monospace',
      weight: 400,
      baseSize: isSquare ? 12.5 : 15,
      color: safePrimary,
      maxWidth: rightMaxW,
    });
    drawFittedText(ctx, data.email, splitX + 24, Math.round(H * 0.49), {
      family: bodyFamily,
      weight: 400,
      baseSize: isSquare ? 13 : 16,
      color: safePrimary,
      maxWidth: rightMaxW,
    });
    drawFittedText(ctx, data.location, splitX + 24, Math.round(H * 0.64), {
      family: bodyFamily,
      weight: 400,
      baseSize: isSquare ? 13 : 16,
      color: safeMuted,
      maxWidth: rightMaxW,
    });
    drawFittedText(ctx, data.website, splitX + 24, Math.round(H * 0.79), {
      family: bodyFamily,
      weight: 400,
      baseSize: isSquare ? 13 : 16,
      color: safeMuted,
      maxWidth: rightMaxW,
    });
  } else if (config.layoutId === 'architectural') {
    const avatarSize = isSquare ? 94 : 104;
    const drewAvatar = await drawCardAvatar(
      ctx,
      config,
      palette,
      padX,
      Math.round(H * 0.625),
      avatarSize,
    );
    const leftTextX = drewAvatar ? padX + avatarSize + 20 : padX;
    const leftMaxW = Math.round(innerW * 0.52) - (drewAvatar ? avatarSize + 20 : 0);
    const rightMaxW = Math.round(innerW * 0.45);
    await drawLogoOrEmblem(ctx, config, padX, padY, 36, safePrimary, safeSecondary);
    drawFittedText(ctx, companyName, padX + 48, padY + 21, {
      family: displayFamily,
      weight: 600,
      baseSize: 22,
      color: safePrimary,
      maxWidth: innerW - 48,
    });
    drawFittedText(ctx, data.companyTagline, padX + 48, padY + 41, {
      family: bodyFamily,
      weight: 400,
      baseSize: 13,
      color: safeMuted,
      maxWidth: innerW - 48,
    });
    ctx.strokeStyle = safeBorder;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padX, Math.round(H * 0.56));
    ctx.lineTo(W - padX, Math.round(H * 0.56));
    ctx.stroke();
    drawFittedText(ctx, fullName, leftTextX, Math.round(H * 0.69), {
      family: displayFamily,
      weight: 600,
      baseSize: isSquare ? 26 : 32,
      color: safePrimary,
      maxWidth: leftMaxW,
    });
    drawFittedText(ctx, data.primaryRole, leftTextX, Math.round(H * 0.78), {
      family: bodyFamily,
      weight: 500,
      baseSize: isSquare ? 15 : 18,
      color: safeSecondary,
      maxWidth: leftMaxW,
    });
    drawFittedText(ctx, data.secondaryRole, leftTextX, Math.round(H * 0.86), {
      family: bodyFamily,
      weight: 400,
      baseSize: isSquare ? 14 : 16,
      color: safeMuted,
      maxWidth: leftMaxW,
    });
    drawFittedText(ctx, data.phone, W - padX, Math.round(H * 0.67), {
      family: '"JetBrains Mono", monospace',
      weight: 400,
      baseSize: isSquare ? 12 : 15,
      color: safePrimary,
      maxWidth: rightMaxW,
      align: 'right',
    });
    drawFittedText(ctx, data.email, W - padX, Math.round(H * 0.75), {
      family: bodyFamily,
      weight: 400,
      baseSize: isSquare ? 12.5 : 15.5,
      color: safePrimary,
      maxWidth: rightMaxW,
      align: 'right',
    });
    drawFittedText(ctx, data.location, W - padX, Math.round(H * 0.83), {
      family: bodyFamily,
      weight: 400,
      baseSize: isSquare ? 12.5 : 15,
      color: safeMuted,
      maxWidth: rightMaxW,
      align: 'right',
    });
    drawFittedText(ctx, data.website, W - padX, Math.round(H * 0.91), {
      family: bodyFamily,
      weight: 400,
      baseSize: isSquare ? 12.5 : 15,
      color: safeMuted,
      maxWidth: rightMaxW,
      align: 'right',
    });
  } else {
    const col2X = Math.round(W * 0.52);
    const contactY = Math.round(H * 0.68);
    const avatarSize = isSquare ? 96 : 108;
    const drewAvatar = await drawCardAvatar(ctx, config, palette, padX, padY, avatarSize);
    const identityX = drewAvatar ? padX + avatarSize + 22 : padX;
    const identityMaxW = Math.round(innerW * 0.56) - (drewAvatar ? avatarSize + 22 : 0);
    const companyMaxW = Math.round(innerW * 0.36);
    const contactMaxW = Math.round(W * 0.44 - padX - 24);

    drawFittedText(ctx, fullName, identityX, padY + 34, {
      family: displayFamily,
      weight: 600,
      baseSize: isSquare ? 27 : 34,
      color: safePrimary,
      maxWidth: identityMaxW,
    });
    drawFittedText(ctx, data.primaryRole, identityX, padY + 68, {
      family: bodyFamily,
      weight: 500,
      baseSize: isSquare ? 15.5 : 19,
      color: safeSecondary,
      maxWidth: identityMaxW,
    });
    drawFittedText(ctx, data.secondaryRole, identityX, padY + 94, {
      family: bodyFamily,
      weight: 400,
      baseSize: isSquare ? 14.5 : 18,
      color: safeMuted,
      maxWidth: identityMaxW,
    });
    await drawLogoOrEmblem(ctx, config, W - padX - 34, padY, 34, safePrimary, safeSecondary);
    drawFittedText(ctx, companyName, W - padX - 46, padY + 21, {
      family: displayFamily,
      weight: 600,
      baseSize: isSquare ? 17 : 22,
      color: safePrimary,
      maxWidth: companyMaxW,
      align: 'right',
    });
    drawFittedText(ctx, data.companyTagline, W - padX - 46, padY + 42, {
      family: bodyFamily,
      weight: 400,
      baseSize: isSquare ? 11 : 13,
      color: safeMuted,
      maxWidth: companyMaxW,
      align: 'right',
    });
    ctx.strokeStyle = safeBorder;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(padX, Math.round(H * 0.54));
    ctx.lineTo(W - padX, Math.round(H * 0.54));
    ctx.stroke();

    drawContactIcon(ctx, 'phone', padX, contactY, safeSecondary);
    drawFittedText(ctx, data.phone, padX + 28, contactY + 14, {
      family: '"JetBrains Mono", monospace',
      weight: 400,
      baseSize: isSquare ? 12 : 15.5,
      color: safePrimary,
      maxWidth: contactMaxW,
    });

    drawContactIcon(ctx, 'email', col2X, contactY, safeSecondary);
    drawFittedText(ctx, data.email, col2X + 28, contactY + 14, {
      family: bodyFamily,
      weight: 400,
      baseSize: isSquare ? 12.5 : 16.5,
      color: safePrimary,
      maxWidth: contactMaxW,
    });

    drawContactIcon(ctx, 'location', padX, contactY + 48, safeSecondary);
    drawFittedText(ctx, data.location, padX + 28, contactY + 62, {
      family: bodyFamily,
      weight: 400,
      baseSize: isSquare ? 12.5 : 16.5,
      color: safeMuted,
      maxWidth: contactMaxW,
    });

    drawContactIcon(ctx, 'website', col2X, contactY + 48, safeSecondary);
    drawFittedText(ctx, data.website, col2X + 28, contactY + 62, {
      family: bodyFamily,
      weight: 400,
      baseSize: isSquare ? 12.5 : 16.5,
      color: safeMuted,
      maxWidth: contactMaxW,
    });
  }

  return finalizeCanvasPng(canvas);
}

/**
 * Renders the back of the business card directly on an HTML5 Canvas at true 300 DPI
 * after waiting for Google Fonts to load, keeping QR modules razor-sharp.
 */
export async function renderCardBackToPngBlob(
  config: CardDesignConfig,
  palette: ColorPalette,
  dimension: CardDimensionSpec,
  dpi = 300,
): Promise<Blob> {
  const {displayFamily, bodyFamily} = await ensureCardFontsLoaded(config);
  const W = Math.round(dimension.widthMm * 10);
  const H = Math.round(dimension.heightMm * 10);
  const pxWidth = Math.round((dimension.widthMm / 25.4) * dpi);
  const pxHeight = Math.round((dimension.heightMm / 25.4) * dpi);
  const isSquare = dimension.id === 'square-modern';

  const canvas = document.createElement('canvas');
  canvas.width = pxWidth;
  canvas.height = pxHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable.');
  }

  ctx.scale(pxWidth / W, pxHeight / H);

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

  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, bgStart);
  grad.addColorStop(1, bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.fillStyle = accentMark;
  ctx.globalAlpha = 0.07;
  ctx.beginPath();
  ctx.arc(40, H - 40, 175, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const padX = Math.round(W * 0.085);
  const padY = Math.round(H * 0.13);
  const {data} = config;
  const companyName = data.companyName || 'Company';
  const shortcuts = (config.linkShortcuts ?? []).filter(
    (s) => s.label.trim().length > 0 && Boolean(sanitizeWebsiteUrl(s.url)),
  );
  const nfc = config.nfcConfig ?? DEFAULT_NFC_CONFIG;
  const showNfcBadge = nfc.enabled && nfc.showBadgeOnBack;
  const nfcInstruction = nfc.tapInstruction.trim() || 'Tap phone to save contact';
  const shortcutsSummary = shortcuts
    .slice(0, 3)
    .map((s) => s.label)
    .join(' · ');

  if (config.includeQrOnBack) {
    const boxSize = Math.round(Math.min(W, H) * (isSquare ? 0.34 : 0.38));
    const boxX = W - padX - boxSize;
    const boxY = Math.round((H - boxSize) / 2) - 10;
    const leftBudget = Math.max(180, boxX - padX - 24);

    await drawLogoOrEmblem(ctx, config, padX, padY, 48, mainText, accentMark);
    drawFittedText(ctx, companyName, padX + 62, padY + 26, {
      family: displayFamily,
      weight: 600,
      baseSize: isSquare ? 22 : 27,
      color: mainText,
      maxWidth: leftBudget - 62,
    });
    drawFittedText(ctx, data.companyTagline, padX + 62, padY + 50, {
      family: bodyFamily,
      weight: 400,
      baseSize: 15,
      color: mutedText,
      maxWidth: leftBudget - 62,
    });

    if (showNfcBadge) {
      const nfcYOffset = shortcuts.length > 0 ? H - padY - 78 : H - padY - 56;
      drawNfcGlyph(ctx, padX, nfcYOffset - 15, 18, accentMark);
      drawFittedText(ctx, nfcInstruction, padX + 24, nfcYOffset, {
        family: bodyFamily,
        weight: 500,
        baseSize: 14,
        color: accentMark,
        maxWidth: leftBudget - 24,
      });
    }

    if (shortcuts.length > 0) {
      drawFittedText(ctx, shortcutsSummary, padX, H - padY - 52, {
        family: bodyFamily,
        weight: 400,
        baseSize: 13,
        color: mutedText,
        maxWidth: leftBudget,
      });
    }

    drawFittedText(ctx, data.fullName, padX, H - padY - 26, {
      family: bodyFamily,
      weight: 500,
      baseSize: 18,
      color: mainText,
      maxWidth: leftBudget,
    });
    drawFittedText(ctx, data.website, padX, H - padY, {
      family: bodyFamily,
      weight: 400,
      baseSize: 15,
      color: mutedText,
      maxWidth: leftBudget,
    });

    const safeQrBorder = sanitizeHexColor(palette.borderColor, '#D6E0DC');
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxSize, boxSize, 14);
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = safeQrBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    const qrPayload = getQrPayload(data, config.qrMode, shortcuts);
    const {moduleCount, pathData} = buildQrPathData(qrPayload);
    const qrSize = boxSize - 28;
    const qrScale = qrSize / moduleCount;
    ctx.save();
    ctx.translate(boxX + 14, boxY + 14);
    ctx.scale(qrScale, qrScale);
    ctx.fillStyle = qrForeground;
    ctx.fill(new Path2D(pathData));
    ctx.restore();

    const scanLabel =
      config.qrMode === 'vcard' ? 'Scan to save contact' : 'Scan to open website';
    drawFittedText(ctx, scanLabel, boxX + boxSize / 2, boxY + boxSize + 26, {
      family: bodyFamily,
      weight: 500,
      baseSize: 14,
      color: mutedText,
      maxWidth: boxSize + 20,
      align: 'center',
    });
  } else {
    const cx = Math.round(W / 2);
    await drawLogoOrEmblem(ctx, config, cx - 28, Math.round(H / 2 - 58), 56, mainText, accentMark);
    drawFittedText(ctx, companyName, cx, Math.round(H / 2 + 24), {
      family: displayFamily,
      weight: 600,
      baseSize: 28,
      color: mainText,
      maxWidth: W - padX * 2,
      align: 'center',
    });
    drawFittedText(ctx, data.companyTagline, cx, Math.round(H / 2 + 52), {
      family: bodyFamily,
      weight: 400,
      baseSize: 16,
      color: mutedText,
      maxWidth: W - padX * 2,
      align: 'center',
    });

    if (showNfcBadge) {
      drawNfcGlyph(ctx, cx - 96, Math.round(H / 2 + 74), 16, accentMark);
      drawFittedText(ctx, nfcInstruction, cx + 10, Math.round(H / 2 + 87), {
        family: bodyFamily,
        weight: 500,
        baseSize: 14,
        color: accentMark,
        maxWidth: W - padX * 2 - 32,
        align: 'center',
      });
    }

    if (shortcuts.length > 0) {
      drawFittedText(
        ctx,
        shortcutsSummary,
        cx,
        Math.round(H / 2 + (showNfcBadge ? 112 : 84)),
        {
          family: bodyFamily,
          weight: 400,
          baseSize: 13,
          color: mutedText,
          maxWidth: W - padX * 2,
          align: 'center',
        },
      );
    }
  }

  return finalizeCanvasPng(canvas);
}

export async function downloadCardFrontPng(
  config: CardDesignConfig,
  palette: ColorPalette,
  dimension: CardDimensionSpec,
  filename: string,
  dpi = 300,
): Promise<void> {
  const blob = await renderCardFrontToPngBlob(config, palette, dimension, dpi);
  triggerBlobDownload(blob, filename);
}

export async function downloadCardBackPng(
  config: CardDesignConfig,
  palette: ColorPalette,
  dimension: CardDimensionSpec,
  filename: string,
  dpi = 300,
): Promise<void> {
  const blob = await renderCardBackToPngBlob(config, palette, dimension, dpi);
  triggerBlobDownload(blob, filename);
}

/**
 * Renders an SVG markup string to a high-resolution PNG Blob
 * calibrated to the target millimeter dimensions.
 */
export async function renderSvgToHighResPngBlob(
  svgMarkup: string,
  dimension: CardDimensionSpec,
  dpi = 300,
): Promise<Blob> {
  const pxWidth = Math.round((dimension.widthMm / 25.4) * dpi);
  const pxHeight = Math.round((dimension.heightMm / 25.4) * dpi);

  const svgBlob = new Blob([svgMarkup], {type: 'image/svg+xml;charset=utf-8'});
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not rasterize card SVG.'));
      image.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = pxWidth;
    canvas.height = pxHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D canvas context unavailable.');
    }

    ctx.drawImage(img, 0, 0, pxWidth, pxHeight);
    return await finalizeCanvasPng(canvas);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

/**
 * Converts a Blob into a raw base64 string (without a data: URL prefix).
 */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode file content.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Renders an SVG markup string to a high-resolution 300 DPI PNG Blob
 * calibrated to the target millimeter dimensions, then downloads it.
 */
export async function downloadSvgAsHighResPng(
  svgMarkup: string,
  dimension: CardDimensionSpec,
  filename: string,
  dpi = 300,
): Promise<void> {
  const pngBlob = await renderSvgToHighResPngBlob(svgMarkup, dimension, dpi);
  triggerBlobDownload(pngBlob, filename);
}
