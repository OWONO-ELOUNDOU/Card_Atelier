import {describe, expect, it} from 'vitest';
import {STARTER_PRESETS} from '../../data/palettes';
import type {CardDesignConfig, CardLinkShortcut} from '../../types/card';
import {buildVCardPayload, getNfcTapPayload, getQrPayload} from '../vcard';

const SAMPLE_SHORTCUTS: CardLinkShortcut[] = [
  {
    id: 'lnk-1',
    label: 'LinkedIn',
    url: 'https://linkedin.com/in/example',
    kind: 'linkedin',
  },
  {
    id: 'lnk-bad',
    label: 'Unsafe',
    url: 'javascript:alert(1)',
    kind: 'custom',
  },
];

describe('vcard and NFC payload utilities', () => {
  it('builds a valid vCard 3.0 payload with multi-number splitting and safe shortcuts', () => {
    const vcard = buildVCardPayload(
      {
        fullName: 'Claire Moreau',
        primaryRole: 'Principal Architect',
        secondaryRole: 'Urban Design',
        companyName: 'Atelier Nord',
        companyTagline: 'Architecture',
        phone: '+33 1 42 68 55 10 / +33 6 11 22 33 44',
        email: 'claire@atelier-nord.fr',
        location: 'Lyon, France',
        website: 'atelier-nord.fr',
      },
      SAMPLE_SHORTCUTS,
    );

    expect(vcard).toContain('BEGIN:VCARD');
    expect(vcard).toContain('VERSION:3.0');
    expect(vcard).toContain('N:Moreau;Claire;;;');
    expect(vcard).toContain('FN:Claire Moreau');
    expect(vcard).toContain('TEL;TYPE=CELL,VOICE:+33 1 42 68 55 10');
    expect(vcard).toContain('TEL;TYPE=CELL,VOICE:+33 6 11 22 33 44');
    expect(vcard).toContain('URL:https://atelier-nord.fr/');
    expect(vcard).toContain('X-SOCIALPROFILE;TYPE=LinkedIn:https://linkedin.com/in/example');
    expect(vcard).not.toContain('javascript:');
    expect(vcard.endsWith('END:VCARD')).toBe(true);
  });

  it('switches QR payload between vCard and website modes', () => {
    const data = STARTER_PRESETS[0].data;
    expect(getQrPayload(data, 'vcard')).toContain('BEGIN:VCARD');
    expect(getQrPayload(data, 'website')).toBe('https://www.korsa-systems.com/');
  });

  it('resolves NFC tap payload for shortcut, website, and vCard actions', () => {
    const base: CardDesignConfig = {
      ...STARTER_PRESETS[0],
      linkShortcuts: SAMPLE_SHORTCUTS,
      nfcConfig: {
        enabled: true,
        tapInstruction: 'Tap phone',
        tapAction: 'shortcut',
        primaryShortcutId: 'lnk-1',
        showBadgeOnBack: true,
      },
    };

    const shortcutTap = getNfcTapPayload(base);
    expect(shortcutTap.actionLabel).toBe('LinkedIn');
    expect(shortcutTap.targetUrl).toBe('https://linkedin.com/in/example');

    const websiteTap = getNfcTapPayload({
      ...base,
      nfcConfig: {...base.nfcConfig!, tapAction: 'website'},
    });
    expect(websiteTap.actionLabel).toBe('Website URL');
    expect(websiteTap.targetUrl).toBe('https://www.korsa-systems.com/');

    const vcardTap = getNfcTapPayload({
      ...base,
      nfcConfig: {...base.nfcConfig!, tapAction: 'vcard'},
    });
    expect(vcardTap.actionLabel).toBe('vCard Contact (.vcf)');
    expect(vcardTap.payload).toContain('BEGIN:VCARD');
  });
});
