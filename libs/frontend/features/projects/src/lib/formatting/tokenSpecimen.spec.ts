import { describe, expect, it } from 'vitest';
import { tokenSpecimen } from './tokenSpecimen';

describe('tokenSpecimen', () => {
  it('uses bounded typed dimensions and refuses raw CSS, negative radii and nonfinite values', () => {
    expect(tokenSpecimen('dimension', 'spacing.large', { value: 500, unit: 'px' })).toMatchObject({
      valid: true,
      role: 'spacing',
      gapCss: 'min(64px, 500px)',
      bounded: true,
    });
    expect(tokenSpecimen('dimension', 'radius.small', { value: -1, unit: 'px' }).valid).toBe(false);
    expect(tokenSpecimen('dimension', 'spacing.large', 'calc(100vw)').valid).toBe(false);
    expect(tokenSpecimen('dimension', 'size', { value: Infinity, unit: 'px' }).valid).toBe(false);
    expect(tokenSpecimen('number', 'spacing.count', 8).kind).toBe('none');
  });

  it('rejects CSS injection and projects structured typography without promising font availability', () => {
    expect(
      tokenSpecimen('fontFamily', 'font.body', ['Inter', 'url(https://invalid.example/font)'])
        .valid,
    ).toBe(false);
    const result = tokenSpecimen('typography', 'type.body', {
      fontFamily: ['Unverified Family', 'serif'],
      fontSize: { value: 200, unit: 'px' },
      fontWeight: 400,
      letterSpacing: { value: 80, unit: 'px' },
      lineHeight: 20,
    });
    expect(result).toMatchObject({
      valid: true,
      fontFamilies: ['Unverified Family', 'serif'],
      lineHeight: 3,
      fontSizeCss: 'clamp(8px, 200px, 64px)',
    });
    expect(
      tokenSpecimen('typography', 'type.body', { fontFamily: 'Inter', fontSize: '20px' }).valid,
    ).toBe(false);
  });

  it('limits timing previews while retaining valid CSS easing overshoot', () => {
    expect(tokenSpecimen('duration', 'motion.slow', { value: 10, unit: 's' })).toMatchObject({
      valid: true,
      actualDurationMs: 10000,
      bounded: true,
      motion: { durationMs: 2000, easing: 'linear' },
    });
    expect(tokenSpecimen('duration', 'motion.bad', { value: -5, unit: 'ms' }).valid).toBe(false);
    expect(tokenSpecimen('cubicBezier', 'motion.ease', [0.2, -0.5, 0.8, 1.5])).toMatchObject({
      valid: true,
      bounded: true,
      motion: { durationMs: 500, easing: 'cubic-bezier(0.2,-0.5,0.8,1.5)' },
    });
    expect(tokenSpecimen('cubicBezier', 'motion.bad', [-1, 0, 1, 1]).valid).toBe(false);
    expect(tokenSpecimen('cubicBezier', 'motion.extreme', [0, 0, 1, 50]).valid).toBe(false);
  });

  it('creates a bounded shadow only from finite structured values and colors', () => {
    const value = {
      offsetX: { value: 100, unit: 'px' },
      offsetY: { value: 10, unit: 'px' },
      blur: { value: 20, unit: 'px' },
      spread: { value: 0, unit: 'px' },
      color: { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0.2 },
    };
    expect(tokenSpecimen('shadow', 'elevation.card', value)).toMatchObject({
      valid: true,
      bounded: true,
    });
    expect(
      tokenSpecimen('shadow', 'elevation.card', {
        ...value,
        color: 'url(https://invalid.example/image)',
      }).valid,
    ).toBe(false);
    expect(
      tokenSpecimen('shadow', 'elevation.card', { ...value, blur: { value: -1, unit: 'px' } })
        .valid,
    ).toBe(false);
  });
});
