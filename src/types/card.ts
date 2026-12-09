/**
 * Domain types for the minimalist business card studio.
 */

export type CardSide = 'front' | 'back';

export type CardBackVariant = 'inverse' | 'tonal';

export type QrPayloadMode = 'vcard' | 'website';

export type StageViewMode = 'flip' | 'side-by-side';

export interface BusinessCardData {
  fullName: string;
  primaryRole: string;
  secondaryRole: string;
  companyName: string;
  companyTagline: string;
  phone: string;
  email: string;
  location: string;
  website: string;
}

export interface ColorPalette {
  id: string;
  name: string;
  description: string;
  /** Primary ink / deep structural color */
  primary: string;
  /** Secondary harmonious accent color */
  secondary: string;
  /** Muted supporting text color on light surfaces */
  mutedText: string;
  /** Subtle gradient start stop for front card canvas */
  gradientStart: string;
  /** Subtle gradient end stop for front card canvas */
  gradientEnd: string;
  /** Hairline divider and subtle border color */
  borderColor: string;
  /** Back surface subtle gradient start (inverse mode) */
  backGradientStart: string;
  /** Back surface subtle gradient end (inverse mode) */
  backGradientEnd: string;
  /** Text color on inverse back surface */
  backText: string;
  /** Secondary muted text color on inverse back surface */
  backMutedText: string;
  /** Contrast ratio summary for design specification sheet */
  contrastRatio: string;
  /** Indicates whether the front surface is dark-toned */
  isDarkFront?: boolean;
}
