import type {BusinessCardData, ColorPalette} from '../types/card';

/**
 * Default redesigned business card identity for Hermann Owono.
 * Replaces the original company name, logo, and saturated colors
 * with a calm, modern engineering & commercial consultancy identity.
 */
export const DEFAULT_CARD_DATA: BusinessCardData = {
  fullName: 'Hermann Owono',
  primaryRole: 'Software Developer',
  secondaryRole: 'Technico-commercial',
  companyName: 'Korsa Systems',
  companyTagline: 'Engineering & Technical Advisory',
  phone: '696 052 700 / 694 165 744',
  email: 'hermann@korsa-systems.com',
  location: 'Yaoundé, Cameroun',
  website: 'www.korsa-systems.com',
};

/**
 * Curated soft and harmonious color palettes designed for print legibility
 * and gentle tonal gradient transitions.
 */
export const CURATED_PALETTES: ColorPalette[] = [
  {
    id: 'slate-sage',
    name: 'Slate & Sage',
    description: 'Deep Nordic slate paired with soft sage mist on warm pearl paper.',
    primary: '#1E2D2A',
    secondary: '#5D7D74',
    mutedText: '#51605C',
    gradientStart: '#FCFDFC',
    gradientEnd: '#EDF2EF',
    borderColor: '#D6E0DC',
    backGradientStart: '#1E2D2A',
    backGradientEnd: '#2A3F3A',
    backText: '#F4F7F5',
    backMutedText: '#ADC2BB',
    contrastRatio: '12.8:1',
  },
  {
    id: 'midnight-sand',
    name: 'Midnight & Sand',
    description: 'Soft charcoal navy balanced by muted stone taupe on linen stock.',
    primary: '#1F2933',
    secondary: '#8C7A6B',
    mutedText: '#52606D',
    gradientStart: '#FDFCFB',
    gradientEnd: '#F2EEE9',
    borderColor: '#E2DDD5',
    backGradientStart: '#1F2933',
    backGradientEnd: '#2D3A46',
    backText: '#F8F7F4',
    backMutedText: '#C4B7AA',
    contrastRatio: '13.4:1',
  },
  {
    id: 'plum-mist',
    name: 'Dusk & Mist',
    description: 'Muted espresso-plum with soft lavender-slate on cool porcelain.',
    primary: '#292333',
    secondary: '#766D8A',
    mutedText: '#565063',
    gradientStart: '#FCFBFE',
    gradientEnd: '#EFEBF5',
    borderColor: '#DDD7E6',
    backGradientStart: '#292333',
    backGradientEnd: '#383046',
    backText: '#F8F6FB',
    backMutedText: '#BEB7CC',
    contrastRatio: '13.1:1',
  },
  {
    id: 'graphite-glacier',
    name: 'Graphite & Glacier',
    description: 'Matte slate charcoal stock with soft ivory and muted steel blue.',
    primary: '#F3F6F8',
    secondary: '#8BA6B8',
    mutedText: '#B7C4CD',
    gradientStart: '#192127',
    gradientEnd: '#25313A',
    borderColor: '#364652',
    backGradientStart: '#F7F9FA',
    backGradientEnd: '#EAF0F4',
    backText: '#192127',
    backMutedText: '#536572',
    contrastRatio: '12.5:1',
    isDarkFront: true,
  },
];
