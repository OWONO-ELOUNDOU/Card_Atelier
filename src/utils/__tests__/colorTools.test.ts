import {describe, expect, it} from 'vitest';
import {
  buildCustomPalette,
  computeContrastRatio,
  hexToRgb,
  rgbToHex,
} from '../colorTools';

describe('colorTools utilities', () => {
  it('converts between hex and RGB accurately including shorthand hex', () => {
    expect(hexToRgb('#FFFFFF')).toEqual({r: 255, g: 255, b: 255});
    expect(hexToRgb('#0f0')).toEqual({r: 0, g: 255, b: 0});
    expect(rgbToHex({r: 30, g: 45, b: 42})).toBe('#1E2D2A');
    expect(rgbToHex({r: 300, g: -5, b: 128})).toBe('#FF0080');
  });

  it('computes WCAG 2.1 contrast ratio accurately', () => {
    expect(computeContrastRatio('#000000', '#FFFFFF')).toBe('21.0:1');
    expect(computeContrastRatio('#FFFFFF', '#FFFFFF')).toBe('1.0:1');
  });

  it('detects light vs dark fronts when building custom palettes', () => {
    const light = buildCustomPalette('#1E2D2A', '#5D7D74', '#FCFDFC', '#EDF2EF', 'Light');
    expect(light.isDarkFront).toBe(false);
    expect(light.backText).toBe('#F6F8F7');
    expect(light.name).toBe('Light');

    const dark = buildCustomPalette('#F3F6F8', '#8BA6B8', '#192127', '#25313A', 'Dark');
    expect(dark.isDarkFront).toBe(true);
    expect(dark.backText).toBe('#192127');
    expect(dark.backGradientStart).toBe('#F8F9FA');
  });

  it('sanitizes invalid custom palette inputs to safe hex fallbacks', () => {
    const palette = buildCustomPalette('invalid', 'url(x)', '#zzz', 'bad');
    expect(palette.primary).toBe('#1E2D2A');
    expect(palette.secondary).toBe('#5D7D74');
    expect(palette.gradientStart).toBe('#FCFDFC');
    expect(palette.gradientEnd).toBe('#EDF2EF');
  });
});
