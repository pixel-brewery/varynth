import { describe, expect, it } from 'vitest';
import { editableTokenText, parseTokenText } from './tokenValue';
import { exactColorHex, tokenText } from './tokenText';

describe('tokenText', () => {
  it('edits exact byte colors compactly without rounding higher-precision source colors', () => {
    const exact = { colorSpace: 'srgb', components: [37 / 255, 99 / 255, 235 / 255], alpha: 1 };
    expect(exactColorHex(exact)).toBe('#2563eb');
    expect(parseTokenText(editableTokenText(exact), exact)).toEqual(exact);
    const precise = { colorSpace: 'srgb', components: [0.123456789, 0.5, 0.9], alpha: 0.81 };
    expect(exactColorHex(precise)).toBeNull();
    expect(parseTokenText(editableTokenText(precise), precise)).toEqual(precise);
    expect(exactColorHex({ ...exact, components: [Infinity, 0, 0] })).toBeNull();
  });

  it('bounds a reading projection while preserving the complete editable value', () => {
    const original = 'A long value '.repeat(100);
    expect(tokenText(original).length).toBeLessThanOrEqual(120);
    expect(tokenText(original)).toMatch(/…$/);
    expect(editableTokenText(original)).toBe(original);
    expect(tokenText('{color.brand.primary}')).toBe('{color.brand.primary}');
    expect(tokenText({ value: 8, unit: 'px' })).toBe('8px');
  });
});
