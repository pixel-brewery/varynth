import type { ISchema0 } from '../../api/models/ISchema0';
import { exactColorHex } from './tokenText';

function isJson(value: unknown): value is ISchema0 {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJson);
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.entries(value).every(
      ([key, entry]) => !['__proto__', 'constructor', 'prototype'].includes(key) && isJson(entry),
    )
  );
}

/** Source strings remain directly editable; composite values use explicit JSON. */
export function editableTokenText(value: ISchema0): string {
  return (
    exactColorHex(value) ?? (typeof value === 'string' ? value : JSON.stringify(value, null, 2))
  );
}

/** This only parses the editor format; the backend owns DTCG semantic validation. */
export function parseTokenText(text: string, original: ISchema0): ISchema0 {
  const input = text.trim();
  if (/^\{[^{}":,\s[\]]+\}$/.test(input)) return input;
  if (/^#[a-f\d]{6}([a-f\d]{2})?$/i.test(input)) {
    return {
      colorSpace: 'srgb',
      components: [1, 3, 5].map((offset) => parseInt(input.slice(offset, offset + 2), 16) / 255),
      alpha: input.length === 9 ? parseInt(input.slice(7, 9), 16) / 255 : 1,
    };
  }
  try {
    const value: unknown = JSON.parse(input);
    if (!isJson(value)) throw new Error('Invalid editor JSON.');
    return value;
  } catch (error) {
    if (
      typeof original === 'string' &&
      input &&
      !input.startsWith('[') &&
      !input.startsWith('{') &&
      !input.startsWith('"')
    )
      return text;
    throw error;
  }
}
