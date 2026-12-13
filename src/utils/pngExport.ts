import type {CardDimensionSpec} from '../types/card';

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

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png', 1),
    );
    if (!pngBlob) {
      throw new Error('Failed to encode PNG output.');
    }

    return pngBlob;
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
  const pngUrl = URL.createObjectURL(pngBlob);
  const anchor = document.createElement('a');
  anchor.href = pngUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(pngUrl);
}
