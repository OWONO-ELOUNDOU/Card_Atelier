/**
 * Core domain types for the Business Card Creator & Redesign Studio.
 */

export type CardSide = 'front' | 'back';

export type CardBackVariant = 'inverse' | 'tonal';

export type QrPayloadMode = 'vcard' | 'website';

export type StageViewMode = 'flip' | 'side-by-side';

export type WorkspaceTab = 'studio' | 'redesign' | 'library' | 'print';

export type CardLayoutId =
  | 'minimal-split'
  | 'architectural'
  | 'centered-editorial'
  | 'executive-column';

export type BrandEmblemId = 'aperture' | 'prism' | 'monolith' | 'lattice';

export type FontPairingId =
  | 'jakarta-dm'
  | 'outfit-jakarta'
  | 'cormorant-dm'
  | 'playfair-inter'
  | 'space-dm'
  | 'merriweather-jakarta';

export type PrintSheetMode = 'pair' | 'multi-up';

export interface CardDimensionSpec {
  id: string;
  label: string;
  region: string;
  widthMm: number;
  heightMm: number;
  bleedMm: number;
  description: string;
}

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
  primary: string;
  secondary: string;
  mutedText: string;
  gradientStart: string;
  gradientEnd: string;
  borderColor: string;
  backGradientStart: string;
  backGradientEnd: string;
  backText: string;
  backMutedText: string;
  contrastRatio: string;
  isDarkFront?: boolean;
}

export type CardSourceType = 'created' | 'redesigned';

export interface CardDesignConfig {
  id: string;
  ownerId?: string;
  title: string;
  sourceType?: CardSourceType;
  updatedAt: string;
  createdAt?: string;
  data: BusinessCardData;
  paletteId: string;
  customPalette?: ColorPalette;
  useCustomPalette: boolean;
  dimensionId: string;
  layoutId: CardLayoutId;
  fontPairingId: FontPairingId;
  emblemId: BrandEmblemId;
  customLogoDataUrl?: string;
  backVariant: CardBackVariant;
  includeQrOnBack: boolean;
  qrMode: QrPayloadMode;
  subtleGradient: boolean;
}

export interface UserProfileData {
  uid: string;
  displayName: string;
  businessName: string;
  email: string;
  emailNotificationsEnabled: boolean;
}

export interface UploadedCardAnalysis {
  imageDataUrl: string;
  fileName: string;
  width: number;
  height: number;
  extractedHexes: string[];
  suggestedPalette: ColorPalette;
}
