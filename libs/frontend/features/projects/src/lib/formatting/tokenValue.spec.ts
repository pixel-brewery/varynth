import { describe, expect, it } from 'vitest';
import { editableTokenText, parseTokenText } from './tokenValue';

describe('tokenValue', () => {
  it('keeps aliases and converts an explicit color edit into DTCG sRGB data', () => {
    expect(
      parseTokenText('{color.brand.primary}', { colorSpace: 'srgb', components: [0, 0, 0] }),
    ).toBe('{color.brand.primary}');
    expect(parseTokenText('#ff800080', {})).toEqual({
      colorSpace: 'srgb',
      components: [1, 128 / 255, 0],
      alpha: 128 / 255,
    });
    expect(editableTokenText('{spacing.base}')).toBe('{spacing.base}');
  });

  it('preserves JSON types and refuses prototype-changing or broken composite edits', () => {
    expect(parseTokenText('0', 8)).toBe(0);
    expect(parseTokenText('false', true)).toBe(false);
    expect(parseTokenText('[1,2]', [])).toEqual([1, 2]);
    expect(parseTokenText('{"value":2,"unit":"px"}', {})).toEqual({ value: 2, unit: 'px' });
    expect(() => parseTokenText('{"__proto__":{"polluted":true}}', {})).toThrow();
    expect(() => parseTokenText('{"components":', {})).toThrow();
  });
});
