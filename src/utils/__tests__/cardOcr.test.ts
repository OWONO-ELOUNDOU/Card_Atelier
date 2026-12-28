import {describe, expect, it} from 'vitest';
import {parseBusinessCardText} from '../cardOcr';

describe('parseBusinessCardText (EN/FR OCR parser)', () => {
  it('extracts structured details from a French business card', () => {
    const sample = `
      Claire Mbarga
      Directrice Commerciale
      Atelier Lumière SARL
      +237 699 12 34 56 / +237 677 89 01 23
      claire@atelier-lumiere.cm
      www.atelier-lumiere.cm
      Yaoundé, Cameroun
    `;
    const parsed = parseBusinessCardText(sample);
    expect(parsed.fullName).toBe('Claire Mbarga');
    expect(parsed.primaryRole).toBe('Directrice Commerciale');
    expect(parsed.companyName).toBe('Atelier Lumière SARL');
    expect(parsed.email).toBe('claire@atelier-lumiere.cm');
    expect(parsed.website).toBe('atelier-lumiere.cm');
    expect(parsed.phone).toContain('+237 699 12 34 56');
    expect(parsed.phone).toContain('+237 677 89 01 23');
    expect(parsed.location).toBe('Yaoundé, Cameroun');
  });

  it('extracts structured details from an English business card', () => {
    const sample = `
      David Laurent
      Lead Product Designer
      Northstar Studio Inc.
      +1 (415) 555-0192
      david@northstar.studio
      https://northstar.studio
      San Francisco, USA
    `;
    const parsed = parseBusinessCardText(sample);
    expect(parsed.fullName).toBe('David Laurent');
    expect(parsed.primaryRole).toBe('Lead Product Designer');
    expect(parsed.companyName).toBe('Northstar Studio Inc.');
    expect(parsed.email).toBe('david@northstar.studio');
    expect(parsed.website).toBe('northstar.studio');
    expect(parsed.phone).toBe('+1 (415) 555-0192');
    expect(parsed.location).toBe('San Francisco, USA');
  });

  it('does not confuse email domains with website URLs', () => {
    const sample = `
      Marc Petit
      marc.petit@example-corp.fr
    `;
    const parsed = parseBusinessCardText(sample);
    expect(parsed.email).toBe('marc.petit@example-corp.fr');
    expect(parsed.website).toBeUndefined();
  });
});
