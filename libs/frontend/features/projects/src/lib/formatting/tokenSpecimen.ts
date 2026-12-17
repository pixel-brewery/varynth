import type { ISchema0 } from '../../api/models/ISchema0';
import type { ITokenSpecimen } from '../models/ITokenSpecimen';

function object(value: ISchema0 | undefined): value is Record<string, ISchema0> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function finite(value: ISchema0 | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
function dimension(
  value: ISchema0 | undefined,
): { value: number; unit: 'px' | 'rem'; css: string } | null {
  if (
    !object(value) ||
    !finite(value['value']) ||
    Math.abs(value['value']) > 1_000_000 ||
    !['px', 'rem'].includes(String(value['unit']))
  )
    return null;
  const unit = value['unit'] === 'rem' ? 'rem' : 'px';
  return { value: value['value'], unit, css: `${value['value']}${unit}` };
}
function families(value: ISchema0 | undefined): string[] | null {
  const items = typeof value === 'string' ? [value] : Array.isArray(value) ? value : [];
  if (
    !items.length ||
    items.length > 8 ||
    !items.every((item) => typeof item === 'string' && /^[\p{L}\p{N} ._-]{1,100}$/u.test(item))
  )
    return null;
  return items.filter((item): item is string => typeof item === 'string');
}
function weight(value: ISchema0 | undefined): number | null {
  if (finite(value) && value >= 1 && value <= 1000) return value;
  const names: Record<string, number> = {
    thin: 100,
    hairline: 100,
    'extra-light': 200,
    'ultra-light': 200,
    light: 300,
    normal: 400,
    regular: 400,
    book: 400,
    medium: 500,
    'semi-bold': 600,
    'demi-bold': 600,
    bold: 700,
    'extra-bold': 800,
    'ultra-bold': 800,
    black: 900,
    heavy: 900,
    'extra-black': 950,
    'ultra-black': 950,
  };
  return typeof value === 'string' && Object.hasOwn(names, value) ? names[value]! : null;
}
function color(value: ISchema0 | undefined): string | null {
  if (typeof value === 'string' && /^#[a-f\d]{6}([a-f\d]{2})?$/i.test(value)) return value;
  if (
    !object(value) ||
    value['colorSpace'] !== 'srgb' ||
    !Array.isArray(value['components']) ||
    value['components'].length !== 3 ||
    !value['components'].every((entry) => finite(entry) && entry >= 0 && entry <= 1)
  )
    return null;
  const alpha = value['alpha'] === undefined ? 1 : value['alpha'];
  if (!finite(alpha) || alpha < 0 || alpha > 1) return null;
  return `rgb(${value['components'].map((entry) => Math.round(Number(entry) * 255)).join(' ')} / ${alpha})`;
}
function shadow(value: ISchema0): string | null {
  if (!object(value)) return null;
  const x = dimension(value['offsetX']);
  const y = dimension(value['offsetY']);
  const blur = dimension(value['blur']);
  const spread = dimension(value['spread']);
  const fill = color(value['color']);
  if (
    !x ||
    !y ||
    !blur ||
    !spread ||
    blur.value < 0 ||
    !fill ||
    (value['inset'] !== undefined && typeof value['inset'] !== 'boolean')
  )
    return null;
  return `${value['inset'] ? 'inset ' : ''}clamp(-48px, ${x.css}, 48px) clamp(-48px, ${y.css}, 48px) clamp(0px, ${blur.css}, 64px) clamp(-32px, ${spread.css}, 32px) ${fill}`;
}

/** Creates bounded CSS from typed finite data; raw CSS and URLs are never interpreted. */
export function tokenSpecimen(type: string, path: string, value: ISchema0): ITokenSpecimen {
  const base: ITokenSpecimen = { kind: 'none', valid: true, bounded: false, fontFamilies: [] };
  if (type === 'dimension') {
    const measure = dimension(value);
    if (!measure) return { ...base, kind: 'dimension', valid: false };
    const role = /(^|\.)(radius|radii)(\.|$)/i.test(path)
      ? 'radius'
      : /(^|\.)(space|spacing|gap|padding)(\.|$)/i.test(path)
        ? 'spacing'
        : /font.*size|typography.*size/i.test(path)
          ? 'fontSize'
          : 'measure';
    if (role !== 'measure' && measure.value < 0)
      return { ...base, kind: 'dimension', role, valid: false };
    return {
      ...base,
      kind: 'dimension',
      role,
      bounded: true,
      sizeCss: `min(160px, ${Math.abs(measure.value)}${measure.unit})`,
      radiusCss: `min(40px, ${measure.css})`,
      gapCss: `min(64px, ${measure.css})`,
      ...(role === 'fontSize' ? { fontSizeCss: `clamp(8px, ${measure.css}, 64px)` } : {}),
    };
  }
  if (type === 'fontFamily') {
    const fontFamilies = families(value);
    return {
      ...base,
      kind: 'font',
      valid: fontFamilies !== null,
      fontFamilies: fontFamilies ?? [],
    };
  }
  if (type === 'fontWeight') {
    const fontWeight = weight(value);
    return {
      ...base,
      kind: 'font',
      valid: fontWeight !== null,
      ...(fontWeight !== null ? { fontWeight } : {}),
    };
  }
  if (type === 'typography') {
    if (!object(value)) return { ...base, kind: 'typography', valid: false };
    const fontFamilies = families(value['fontFamily']);
    const fontSize = dimension(value['fontSize']);
    const fontWeight = weight(value['fontWeight']);
    const letterSpacing = dimension(value['letterSpacing']);
    if (
      !fontFamilies ||
      !fontSize ||
      fontSize.value <= 0 ||
      fontWeight === null ||
      !letterSpacing ||
      !finite(value['lineHeight']) ||
      value['lineHeight'] <= 0
    )
      return { ...base, kind: 'typography', valid: false };
    return {
      ...base,
      kind: 'typography',
      bounded: true,
      fontFamilies,
      fontSizeCss: `clamp(8px, ${fontSize.css}, 64px)`,
      fontWeight,
      letterSpacingCss: `clamp(-4px, ${letterSpacing.css}, 12px)`,
      lineHeight: Math.max(0.75, Math.min(3, value['lineHeight'])),
    };
  }
  if (type === 'shadow') {
    const entries = Array.isArray(value) ? value : [value];
    const shadows = entries.slice(0, 4).map(shadow);
    return {
      ...base,
      kind: 'shadow',
      bounded: true,
      valid: entries.length > 0 && shadows.every((entry) => entry !== null),
      shadowCss: shadows.every((entry) => entry !== null) ? shadows.join(', ') : undefined,
    };
  }
  if (type === 'duration') {
    if (
      !object(value) ||
      !finite(value['value']) ||
      value['value'] < 0 ||
      !['ms', 's'].includes(String(value['unit']))
    )
      return { ...base, kind: 'duration', valid: false };
    const duration = value['value'] * (value['unit'] === 's' ? 1000 : 1);
    if (!Number.isFinite(duration) || duration > 1_000_000_000)
      return { ...base, kind: 'duration', valid: false };
    return {
      ...base,
      kind: 'duration',
      bounded: duration > 2000,
      actualDurationMs: duration,
      motion: { durationMs: Math.min(2000, duration), easing: 'linear' },
    };
  }
  if (type === 'cubicBezier') {
    if (!Array.isArray(value) || value.length !== 4 || !value.every(finite))
      return { ...base, kind: 'cubicBezier', valid: false };
    const [x1, y1, x2, y2] = value;
    if (
      x1 === undefined ||
      y1 === undefined ||
      x2 === undefined ||
      y2 === undefined ||
      x1 < 0 ||
      x1 > 1 ||
      x2 < 0 ||
      x2 > 1 ||
      Math.abs(y1) > 4 ||
      Math.abs(y2) > 4
    )
      return { ...base, kind: 'cubicBezier', valid: false };
    const p1 = `${10 + x1 * 80} ${90 - y1 * 80}`;
    const p2 = `${10 + x2 * 80} ${90 - y2 * 80}`;
    return {
      ...base,
      kind: 'cubicBezier',
      bounded: y1 < 0 || y1 > 1 || y2 < 0 || y2 > 1,
      curvePath: `M 10 90 C ${p1} ${p2} 90 10`,
      curveGuides: `M 10 90 L ${p1} M 90 10 L ${p2}`,
      motion: { durationMs: 500, easing: `cubic-bezier(${value.join(',')})` },
    };
  }
  return base;
}
