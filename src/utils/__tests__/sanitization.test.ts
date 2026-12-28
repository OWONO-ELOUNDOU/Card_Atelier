import {describe, expect, it} from 'vitest';
import {
  escapeVCardField,
  escapeXml,
  isSafeRasterDataUrl,
  sanitizeFilename,
  sanitizeHexColor,
  sanitizeText,
  sanitizeWebsiteUrl,
  validateImageUpload,
} from '../sanitization';

describe('sanitization utilities', () => {
  it('strips ASCII control characters and caps length in sanitizeText', () => {
    expect(sanitizeText('Hello\u0000\u0007World\n!', 20)).toBe('HelloWorld!');
    expect(sanitizeText('abcdefghij', 5)).toBe('abcde');
  });

  it('validates hex colors and falls back safely on injection attempts', () => {
    expect(sanitizeHexColor('#1E2D2A')).toBe('#1E2D2A');
    expect(sanitizeHexColor('#abc')).toBe('#abc');
    expect(sanitizeHexColor('#12345678')).toBe('#12345678');
    expect(sanitizeHexColor('red; background:url(x)', '#000000')).toBe('#000000');
    expect(sanitizeHexColor('javascript:alert(1)', '#1E2D2A')).toBe('#1E2D2A');
  });

  it('blocks unsafe URL schemes and normalizes valid domains', () => {
    expect(sanitizeWebsiteUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeWebsiteUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeWebsiteUrl('vbscript:msgbox(1)')).toBe('');
    expect(sanitizeWebsiteUrl('file:///etc/passwd')).toBe('');
    expect(sanitizeWebsiteUrl('blob:https://example.com/123')).toBe('');
    expect(sanitizeWebsiteUrl('example.com')).toBe('https://example.com/');
    expect(sanitizeWebsiteUrl('http://studio.example.org/work')).toBe(
      'http://studio.example.org/work',
    );
  });

  it('escapes vCard reserved characters properly', () => {
    expect(escapeVCardField('Doe; John, Jr.\\Team')).toBe('Doe\\; John\\, Jr.\\\\Team');
  });

  it('escapes XML entities to prevent SVG injection', () => {
    expect(escapeXml('<script>alert("x" & \'y\')</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;',
    );
  });

  it('generates clean filename slugs', () => {
    expect(sanitizeFilename('Hermann Owono / Korsa!')).toBe('hermann-owono-korsa');
    expect(sanitizeFilename('   ***   ')).toBe('business-card');
  });

  it('allows only safe raster data URLs and rejects SVG data URLs', () => {
    expect(isSafeRasterDataUrl('data:image/png;base64,AAAA')).toBe(true);
    expect(isSafeRasterDataUrl('data:image/jpeg;base64,BBBB')).toBe(true);
    expect(isSafeRasterDataUrl('data:image/webp;base64,CCCC')).toBe(true);
    expect(isSafeRasterDataUrl('data:image/svg+xml;base64,DDDD')).toBe(false);
    expect(isSafeRasterDataUrl('https://evil.example/img.png')).toBe(false);
    expect(isSafeRasterDataUrl(undefined)).toBe(false);
  });

  it('validates uploaded image MIME types and size limits', () => {
    const validPng = new File([new Uint8Array(64)], 'logo.png', {type: 'image/png'});
    const badMime = new File([new Uint8Array(64)], 'logo.svg', {type: 'image/svg+xml'});
    const emptyPng = new File([], 'empty.png', {type: 'image/png'});
    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'huge.png', {
      type: 'image/png',
    });

    expect(validateImageUpload(validPng)).toBeNull();
    expect(validateImageUpload(badMime)).toMatch(/PNG, JPG, or WebP/i);
    expect(validateImageUpload(emptyPng)).toMatch(/between 1 byte and 5 MB/i);
    expect(validateImageUpload(oversized)).toMatch(/between 1 byte and 5 MB/i);
  });
});
