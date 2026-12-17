import type { IExportRequest } from '../contracts/IExportRequest';
import { FIGMA_LIMITS } from '../contracts/FigmaLimits';

/** Untrusted iframe input selects data; it never supplies code, paths, URLs or credentials. */
export function parseExportRequest(value: unknown): IExportRequest | null {
  const object = (item: unknown): item is Record<string, unknown> =>
    item !== null && typeof item === 'object' && !Array.isArray(item);
  const ids = (item: unknown, maximum: number): item is string[] =>
    Array.isArray(item) &&
    item.length <= maximum &&
    item.every((id: unknown) => typeof id === 'string' && id.length > 0 && id.length <= 160) &&
    new Set(item).size === item.length;
  const valid = (item: unknown): item is IExportRequest =>
    object(item) &&
    ids(item['collectionIds'], FIGMA_LIMITS.collections) &&
    ids(item['componentIds'], FIGMA_LIMITS.components) &&
    typeof item['includeStyles'] === 'boolean' &&
    typeof item['includeComponents'] === 'boolean' &&
    typeof item['includePreviews'] === 'boolean' &&
    Array.isArray(item['contexts']) &&
    item['contexts'].length > 0 &&
    item['contexts'].length <= FIGMA_LIMITS.contexts &&
    item['contexts'].every(
      (context: unknown) =>
        object(context) &&
        typeof context['id'] === 'string' &&
        /^[a-zA-Z0-9_-]{1,80}$/u.test(context['id']) &&
        typeof context['label'] === 'string' &&
        context['label'].trim().length > 0 &&
        context['label'].length <= 160 &&
        object(context['modes']) &&
        Object.keys(context['modes']).length <= FIGMA_LIMITS.collections &&
        Object.values(context['modes']).every(
          (mode) => typeof mode === 'string' && mode.length > 0 && mode.length <= 160,
        ),
    );
  if (
    !valid(value) ||
    new Set(value.contexts.map((context) => context.id)).size !== value.contexts.length
  )
    return null;
  if (
    value.contexts.some(
      (context) =>
        Object.keys(context.modes).length !== value.collectionIds.length ||
        value.collectionIds.some((id) => !Object.hasOwn(context.modes, id)),
    )
  )
    return null;
  return value;
}
