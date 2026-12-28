import React from 'react';

export type CardFinishPreview = 'none' | 'foil' | 'holographic';

interface CardSheenOverlayProps {
  finish: CardFinishPreview;
  /** Pointer X position expressed as percentage (0..100). */
  pointerX: number;
  /** Pointer Y position expressed as percentage (0..100). */
  pointerY: number;
  /** True when the underlying card face uses a dark surface for balanced specular blending. */
  isDarkSurface: boolean;
}

/**
 * Pure visual simulation overlay for metallic hot-stamp foil and prismatic holographic sheen
 * on the interactive card stage preview. Never exported into print files.
 */
export const CardSheenOverlay: React.FC<CardSheenOverlayProps> = React.memo(
  ({finish, pointerX, pointerY, isDarkSurface}) => {
    if (finish === 'none') {
      return null;
    }

    const clampedX = Math.max(0, Math.min(100, pointerX));
    const clampedY = Math.max(0, Math.min(100, pointerY));
    const angle = 108 + (clampedX - 50) * 0.45 + (clampedY - 50) * 0.2;
    const sweepPos = `${Math.round(clampedX * 1.15)}% ${Math.round(clampedY * 1.15)}%`;

    if (finish === 'foil') {
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 transition-opacity duration-200"
        >
          {/* Brushed metallic champagne/platinum specular band */}
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: isDarkSurface
                ? `linear-gradient(${angle}deg, rgba(255,255,255,0) 14%, rgba(235,205,134,0.22) 34%, rgba(255,248,225,0.44) 47%, rgba(198,162,92,0.26) 58%, rgba(255,255,255,0) 78%)`
                : `linear-gradient(${angle}deg, rgba(255,255,255,0) 16%, rgba(212,175,95,0.16) 35%, rgba(255,252,240,0.46) 47%, rgba(186,154,88,0.18) 60%, rgba(255,255,255,0) 79%)`,
              backgroundSize: '210% 210%',
              backgroundPosition: sweepPos,
              mixBlendMode: isDarkSurface ? 'screen' : 'hard-light',
              opacity: isDarkSurface ? 0.92 : 0.72,
            }}
          />
          {/* Pointer-tracked specular hotspot */}
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `radial-gradient(circle at ${clampedX}% ${clampedY}%, rgba(255,250,235,${
                isDarkSurface ? '0.32' : '0.42'
              }) 0%, rgba(226,196,125,${isDarkSurface ? '0.14' : '0.12'}) 28%, rgba(255,255,255,0) 60%)`,
              mixBlendMode: isDarkSurface ? 'screen' : 'soft-light',
            }}
          />
          {/* Subtle micro-brushed metal grain & crisp embossed edge glint */}
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'repeating-linear-gradient(125deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, rgba(0,0,0,0.015) 1px, rgba(0,0,0,0.015) 3px)',
              boxShadow: isDarkSurface
                ? 'inset 0 0 0 1px rgba(240,214,150,0.34)'
                : 'inset 0 0 0 1px rgba(196,164,98,0.28)',
            }}
          />
        </div>
      );
    }

    // Holographic prismatic pearl sheen
    const hueShift = Math.round((clampedX - 50) * 1.1 + (clampedY - 50) * 0.7);
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-30 transition-opacity duration-200"
      >
        {/* Iridescent spectral interference band */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `linear-gradient(${angle}deg, rgba(255,255,255,0) 10%, rgba(124,231,245,0.34) 26%, rgba(180,168,255,0.36) 40%, rgba(255,182,217,0.34) 54%, rgba(253,230,154,0.34) 68%, rgba(158,242,208,0.3) 80%, rgba(255,255,255,0) 92%)`,
            backgroundSize: '230% 230%',
            backgroundPosition: sweepPos,
            filter: `hue-rotate(${hueShift}deg) saturate(1.12)`,
            mixBlendMode: isDarkSurface ? 'screen' : 'multiply',
            opacity: isDarkSurface ? 0.62 : 0.42,
          }}
        />
        {/* Crisp pearl specular flash tracking pointer */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `radial-gradient(circle at ${clampedX}% ${clampedY}%, rgba(255,255,255,${
              isDarkSurface ? '0.38' : '0.52'
            }) 0%, rgba(210,235,255,${isDarkSurface ? '0.16' : '0.2'}) 24%, rgba(255,255,255,0) 58%)`,
            mixBlendMode: isDarkSurface ? 'screen' : 'soft-light',
          }}
        />
        {/* Micro-diffraction edge shimmer */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'repeating-linear-gradient(135deg, rgba(255,255,255,0.035) 0px, rgba(255,255,255,0.035) 1px, rgba(0,0,0,0.01) 1px, rgba(0,0,0,0.01) 4px)',
            boxShadow: isDarkSurface
              ? 'inset 0 0 0 1px rgba(196,214,255,0.35)'
              : 'inset 0 0 0 1px rgba(145,172,220,0.28)',
          }}
        />
      </div>
    );
  },
);
