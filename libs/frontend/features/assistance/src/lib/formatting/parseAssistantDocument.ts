import type { IDesignDocument } from '../../api/models/IDesignDocument';
import type { ISchema0 } from '../../api/models/ISchema0';

/** Syntax and generated-contract shape only. The backend owns authoritative schema/token semantics. */
export function parseAssistantDocument(text: string): IDesignDocument | null {
  if (!text || new TextEncoder().encode(text).byteLength > 512 * 1024) return null;
  try {
    const value: unknown = JSON.parse(text);
    let nodes = 100_000;
    const json = (item: unknown, depth = 0): item is ISchema0 => {
      if (--nodes < 0 || depth > 80) return false;
      if (item === null || typeof item === 'string' || typeof item === 'boolean') return true;
      if (typeof item === 'number') return Number.isFinite(item);
      if (Array.isArray(item)) return item.every((child: unknown) => json(child, depth + 1));
      return (
        object(item) &&
        Object.entries(item).every(
          ([key, child]) =>
            !['__proto__', 'prototype', 'constructor'].includes(key) && json(child, depth + 1),
        )
      );
    };
    const jsonObject = (item: unknown): item is Record<string, ISchema0> =>
      object(item) && json(item);
    const strings = (item: unknown): boolean =>
      object(item) && Object.values(item).every((entry) => typeof entry === 'string');
    const files = (item: unknown): boolean =>
      array(item) &&
      item.every(
        (entry: unknown) =>
          object(entry) &&
          ['id', 'path', 'sha256', 'mediaType'].every((key) => typeof entry[key] === 'string'),
      );
    const document = (item: unknown): item is IDesignDocument =>
      object(item) &&
      item['schemaVersion'] === 1 &&
      array(item['tokenSets']) &&
      item['tokenSets'].every(
        (entry: unknown) =>
          object(entry) &&
          ['id', 'name', 'path'].every((key) => typeof entry[key] === 'string') &&
          jsonObject(entry['document']),
      ) &&
      jsonObject(item['resolver']) &&
      array(item['contexts']) &&
      item['contexts'].every(
        (entry: unknown) =>
          object(entry) &&
          typeof entry['id'] === 'string' &&
          typeof entry['label'] === 'string' &&
          strings(entry['inputs']),
      ) &&
      array(item['components']) &&
      item['components'].every(
        (entry: unknown) =>
          object(entry) &&
          typeof entry['id'] === 'string' &&
          typeof entry['name'] === 'string' &&
          (entry['description'] === undefined || typeof entry['description'] === 'string') &&
          jsonObject(entry['metadata']) &&
          array(entry['bindings']) &&
          entry['bindings'].every(
            (binding: unknown) =>
              object(binding) &&
              typeof binding['property'] === 'string' &&
              typeof binding['tokenPath'] === 'string' &&
              (binding['contextId'] === undefined || typeof binding['contextId'] === 'string'),
          ),
      ) &&
      array(item['documents']) &&
      item['documents'].every(
        (entry: unknown) =>
          object(entry) &&
          ['id', 'title', 'markdown'].every((key) => typeof entry[key] === 'string'),
      ) &&
      files(item['assetRefs']) &&
      files(item['sourceRefs']) &&
      jsonObject(item['extensions']);
    return document(value) ? value : null;
  } catch {
    return null;
  }
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function array(value: unknown): value is unknown[] {
  return Array.isArray(value);
}
