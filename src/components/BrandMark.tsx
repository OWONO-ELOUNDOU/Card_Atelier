import React from 'react';
import type {BrandEmblemId} from '../types/card';
import {isSafeRasterDataUrl} from '../utils/sanitization';

interface BrandMarkProps {
  emblemId?: BrandEmblemId;
  customLogoDataUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  size?: number;
  className?: string;
}

/**
 * Renders either a user-uploaded raster brand logo or one of four
 * crisp minimalist geometric vector emblems.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  emblemId = 'aperture',
  customLogoDataUrl,
  primaryColor,
  secondaryColor,
  size = 28,
  className = '',
}) => {
  if (isSafeRasterDataUrl(customLogoDataUrl)) {
    return (
      <img
        src={customLogoDataUrl}
        alt="Brand logo"
        decoding="async"
        style={{width: size, height: size}}
        className={`object-contain shrink-0 ${className}`}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {emblemId === 'prism' && (
        <>
          <polygon
            points="18,4 32,28 4,28"
            fill={primaryColor}
            fillOpacity={0.14}
            stroke={primaryColor}
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
          <polygon points="18,12 26,28 10,28" fill={secondaryColor} />
        </>
      )}

      {emblemId === 'monolith' && (
        <>
          <rect x="6" y="6" width="10" height="24" rx="2" fill={primaryColor} />
          <rect
            x="20"
            y="12"
            width="10"
            height="18"
            rx="2"
            fill={secondaryColor}
          />
        </>
      )}

      {emblemId === 'lattice' && (
        <>
          <circle
            cx="14"
            cy="14"
            r="8"
            stroke={primaryColor}
            strokeWidth={2.4}
          />
          <circle
            cx="22"
            cy="22"
            r="8"
            stroke={secondaryColor}
            strokeWidth={2.4}
          />
        </>
      )}

      {emblemId === 'aperture' && (
        <>
          <path
            d="M7 10.5C7 8.567 8.567 7 10.5 7H20.5C24.6421 7 28 10.3579 28 14.5V16.5H24.2V14.5C24.2 12.4565 22.5435 10.8 20.5 10.8H10.8V25.2H15.5V29H10.5C8.567 29 7 27.433 7 25.5V10.5Z"
            fill={primaryColor}
          />
          <path
            d="M29 25.5C29 27.433 27.433 29 25.5 29H18.5V25.2H25.2V19.5H19.5C17.0147 19.5 15 17.4853 15 15V13.8H18.8V15C18.8 15.3866 19.1134 15.7 19.5 15.7H25.5C27.433 15.7 29 17.267 29 19.2V25.5Z"
            fill={secondaryColor}
          />
        </>
      )}
    </svg>
  );
};
