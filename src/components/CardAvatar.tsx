import React, {useId} from 'react';
import type {AvatarStyle, ColorPalette} from '../types/card';
import {
  getAvatarCornerRadiusRatio,
  normalizeAvatarStyle,
  resolveAvatarBorderColor,
} from '../utils/avatarStyle';
import {isSafeRasterDataUrl, sanitizeHexColor} from '../utils/sanitization';

interface CardAvatarProps {
  src?: string;
  avatarStyle?: AvatarStyle;
  palette: ColorPalette;
  alt?: string;
  className?: string;
}

/**
 * Renders a profile portrait/avatar inside a scalable inline SVG with identical
 * mask geometry and border styling to the SVG, 300 DPI PNG, and PDF exporters.
 */
export const CardAvatar: React.FC<CardAvatarProps> = React.memo(
  ({src, avatarStyle, palette, alt = 'Profile portrait', className = ''}) => {
    const rawId = useId();
    if (!isSafeRasterDataUrl(src)) {
      return null;
    }

    const clipId = `avatar-clip-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const style = normalizeAvatarStyle(avatarStyle);
    const borderColor = resolveAvatarBorderColor(style.borderColorMode, palette);
    const gapColor = sanitizeHexColor(palette.gradientStart, '#FCFDFC');
    const ratio = getAvatarCornerRadiusRatio(style.shape);

    // Map borderWidth (1 | 2 | 3) into proportional viewBox units (0..100)
    const strokeW = style.borderWidth === 1 ? 2.4 : style.borderWidth === 2 ? 4 : 5.8;

    let imageInset = 0;
    if (style.borderStyle === 'solid') {
      imageInset = strokeW * 0.55;
    } else if (style.borderStyle === 'ring') {
      imageInset = strokeW + 4.5;
    } else if (style.borderStyle === 'double') {
      imageInset = strokeW * 2 + 3.2;
    }

    const outerSize = 100;
    const imgSize = outerSize - imageInset * 2;
    const imgRx = imgSize * ratio;
    const isCircle = style.shape === 'circle';

    const renderFrame = () => {
      if (style.borderStyle === 'none') {
        return null;
      }

      if (style.borderStyle === 'solid') {
        const half = strokeW / 2;
        const size = outerSize - strokeW;
        return isCircle ? (
          <circle
            cx="50"
            cy="50"
            r={size / 2}
            fill="none"
            stroke={borderColor}
            strokeWidth={strokeW}
          />
        ) : (
          <rect
            x={half}
            y={half}
            width={size}
            height={size}
            rx={size * ratio}
            fill="none"
            stroke={borderColor}
            strokeWidth={strokeW}
          />
        );
      }

      if (style.borderStyle === 'ring') {
        const half = strokeW / 2;
        const outerRectSize = outerSize - strokeW;
        const gapHalf = strokeW + 2.2;
        const gapSize = outerSize - gapHalf * 2;
        return (
          <>
            {isCircle ? (
              <>
                <circle
                  cx="50"
                  cy="50"
                  r={gapSize / 2}
                  fill="none"
                  stroke={gapColor}
                  strokeWidth="4.4"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={outerRectSize / 2}
                  fill="none"
                  stroke={borderColor}
                  strokeWidth={strokeW}
                />
              </>
            ) : (
              <>
                <rect
                  x={gapHalf}
                  y={gapHalf}
                  width={gapSize}
                  height={gapSize}
                  rx={gapSize * ratio}
                  fill="none"
                  stroke={gapColor}
                  strokeWidth="4.4"
                />
                <rect
                  x={half}
                  y={half}
                  width={outerRectSize}
                  height={outerRectSize}
                  rx={outerRectSize * ratio}
                  fill="none"
                  stroke={borderColor}
                  strokeWidth={strokeW}
                />
              </>
            )}
          </>
        );
      }

      // double border: thin outer ring + crisp inner ring
      const outerStroke = strokeW * 0.62;
      const innerStroke = strokeW * 0.55;
      const outerHalf = outerStroke / 2;
      const outerRectSize = outerSize - outerStroke;
      const innerInset = outerStroke + 3.8 + innerStroke / 2;
      const innerSize = outerSize - innerInset * 2;

      return isCircle ? (
        <>
          <circle
            cx="50"
            cy="50"
            r={outerRectSize / 2}
            fill="none"
            stroke={borderColor}
            strokeWidth={outerStroke}
          />
          <circle
            cx="50"
            cy="50"
            r={innerSize / 2}
            fill="none"
            stroke={borderColor}
            strokeWidth={innerStroke}
            strokeOpacity="0.82"
          />
        </>
      ) : (
        <>
          <rect
            x={outerHalf}
            y={outerHalf}
            width={outerRectSize}
            height={outerRectSize}
            rx={outerRectSize * ratio}
            fill="none"
            stroke={borderColor}
            strokeWidth={outerStroke}
          />
          <rect
            x={innerInset}
            y={innerInset}
            width={innerSize}
            height={innerSize}
            rx={innerSize * ratio}
            fill="none"
            stroke={borderColor}
            strokeWidth={innerStroke}
            strokeOpacity="0.82"
          />
        </>
      );
    };

    return (
      <svg
        viewBox="0 0 100 100"
        role="img"
        aria-label={alt}
        className={`block aspect-square shrink-0 ${className}`}
      >
        <defs>
          <clipPath id={clipId}>
            {isCircle ? (
              <circle cx="50" cy="50" r={imgSize / 2} />
            ) : (
              <rect
                x={imageInset}
                y={imageInset}
                width={imgSize}
                height={imgSize}
                rx={imgRx}
              />
            )}
          </clipPath>
        </defs>
        <image
          href={src}
          x={imageInset}
          y={imageInset}
          width={imgSize}
          height={imgSize}
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${clipId})`}
        />
        {renderFrame()}
      </svg>
    );
  },
);
