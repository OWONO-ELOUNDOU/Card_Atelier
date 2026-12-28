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

export type FontCategory = 'serif' | 'grotesque' | 'mono';

export type FontPairingId =
  | 'jakarta-dm'
  | 'outfit-jakarta'
  | 'cormorant-dm'
  | 'playfair-inter'
  | 'space-dm'
  | 'merriweather-jakarta'
  | 'jetbrains-inter'
  | 'space-jetbrains';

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

export type LinkShortcutKind =
  | 'linkedin'
  | 'github'
  | 'portfolio'
  | 'booking'
  | 'whatsapp'
  | 'custom';

export interface CardLinkShortcut {
  id: string;
  label: string;
  url: string;
  kind: LinkShortcutKind;
}

export type NfcTapAction = 'vcard' | 'website' | 'shortcut';

export interface NfcConfig {
  enabled: boolean;
  tapInstruction: string;
  tapAction: NfcTapAction;
  primaryShortcutId?: string;
  showBadgeOnBack: boolean;
}

export type AvatarMaskShape = 'circle' | 'rounded' | 'square';

export type AvatarBorderStyle = 'none' | 'solid' | 'ring' | 'double';

export type AvatarBorderColorMode = 'accent' | 'primary' | 'border' | 'light';

export interface AvatarStyle {
  shape: AvatarMaskShape;
  borderStyle: AvatarBorderStyle;
  borderWidth: 1 | 2 | 3;
  borderColorMode: AvatarBorderColorMode;
}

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
  customAvatarDataUrl?: string;
  avatarStyle?: AvatarStyle;
  backVariant: CardBackVariant;
  includeQrOnBack: boolean;
  qrMode: QrPayloadMode;
  subtleGradient: boolean;
  nfcConfig?: NfcConfig;
  linkShortcuts?: CardLinkShortcut[];
}

export interface UserProfileData {
  uid: string;
  displayName: string;
  businessName: string;
  email: string;
}

export interface UserFeedbackInput {
  fullName: string;
  email: string;
  companyName: string;
  message: string;
}

export interface UserFeedbackRecord extends UserFeedbackInput {
  id: string;
  ownerId: string;
  createdAt: string;
}

export interface UploadedCardAnalysis {
  imageDataUrl: string;
  fileName: string;
  width: number;
  height: number;
  extractedHexes: string[];
  suggestedPalette: ColorPalette;
}
