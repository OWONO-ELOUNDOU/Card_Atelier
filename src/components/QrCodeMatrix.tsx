import React, {useMemo} from 'react';
import QRCode from 'qrcode';

interface QrCodeMatrixProps {
  value: string;
  foregroundColor: string;
  backgroundColor?: string;
  size?: number;
  className?: string;
  ariaLabel?: string;
}

/**
 * Generates a single consolidated SVG path for a QR code matrix.
 * Renders pure vector geometry without innerHTML injection.
 */
export function buildQrPathData(value: string): {
  moduleCount: number;
  pathData: string;
} {
  const safeValue = value.trim() || 'https://korsa-systems.com';
  let qr;
  try {
    qr = QRCode.create(safeValue, {errorCorrectionLevel: 'M'});
  } catch {
    qr = QRCode.create('https://korsa-systems.com', {
      errorCorrectionLevel: 'M',
    });
  }
  const moduleCount = qr.modules.size;
  const data = qr.modules.data;

  const segments: string[] = [];
  for (let row = 0; row < moduleCount; row += 1) {
    for (let col = 0; col < moduleCount; col += 1) {
      if (data[row * moduleCount + col]) {
        segments.push(`M${col},${row}h1v1h-1z`);
      }
    }
  }

  return {
    moduleCount,
    pathData: segments.join(''),
  };
}

/**
 * Crisp, scannable vector QR code component rendered directly in React SVG.
 */
export const QrCodeMatrix: React.FC<QrCodeMatrixProps> = React.memo(({
  value,
  foregroundColor,
  backgroundColor = '#FFFFFF',
  size = 104,
  className = '',
  ariaLabel = 'Scannable QR code for contact details',
}) => {
  const {moduleCount, pathData} = useMemo(() => buildQrPathData(value), [value]);
  const quietZone = 2;
  const viewBoxSize = moduleCount + quietZone * 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={ariaLabel}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={viewBoxSize} height={viewBoxSize} fill={backgroundColor} />
      <g transform={`translate(${quietZone}, ${quietZone})`}>
        <path d={pathData} fill={foregroundColor} />
      </g>
    </svg>
  );
});
