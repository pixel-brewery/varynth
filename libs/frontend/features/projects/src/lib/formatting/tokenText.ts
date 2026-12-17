import type { ISchema0 } from '../../api/models/ISchema0';

/** Return an exact byte color only; never quantize an editable source definition. */
export function exactColorHex(value: ISchema0): string | null {
  if (typeof value === 'string' && /^#[a-f\d]{6}([a-f\d]{2})?$/i.test(value)) return value;
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    value['colorSpace'] !== 'srgb' ||
    !Array.isArray(value['components']) ||
    value['components'].length !== 3
  )
    return null;
  const values = [...value['components'], value['alpha'] ?? 1];
  if (
    !values.every(
      (entry) =>
        typeof entry === 'number' &&
        Number.isFinite(entry) &&
        entry >= 0 &&
        entry <= 1 &&
        Math.abs(entry * 255 - Math.round(entry * 255)) < 1e-10,
    )
  )
    return null;
  const hex = values.map((entry) =>
    Math.round(Number(entry) * 255)
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${hex.slice(0, 3).join('')}${values[3] === 1 ? '' : hex[3]}`;
}

/** Compact reading projection; complete values remain in the source disclosure. */
export function tokenText(value: ISchema0): string {
  const color = exactColorHex(value);
  if (color) return color;
  if (typeof value === 'string') return value.length > 120 ? `${value.slice(0, 119)}…` : value;
  if (
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    typeof value['value'] === 'number' &&
    ['px', 'rem', 'ms', 's'].includes(String(value['unit']))
  )
    return `${value['value']}${value['unit']}`;
  if (Array.isArray(value) && value.every((entry) => typeof entry === 'string'))
    return value.join(', ');
  const text = JSON.stringify(value);
  return text.length > 120 ? `${text.slice(0, 119)}…` : text;
}
