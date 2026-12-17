import type { IFigmaTransfer } from '../contracts/IFigmaTransfer';
import type { ITransferAsset } from '../contracts/ITransferAsset';
import type { JsonValue } from '../contracts/JsonValue';
import { FIGMA_LIMITS } from '../contracts/FigmaLimits';

/** Checks the complete message shape before the iframe packages it. Backend semantics remain authoritative. */
export function isTransferDownload(
  value: unknown,
): value is { transfer: IFigmaTransfer; assets: ITransferAsset[] } {
  const record = (item: unknown): item is Record<string, unknown> =>
    typeof item === 'object' && item !== null && !Array.isArray(item);
  const array = (item: unknown): item is unknown[] => Array.isArray(item);
  const text = (item: unknown): item is string => typeof item === 'string';
  let remaining = 250_000;
  const json = (item: unknown, depth = 0): item is JsonValue => {
    if (--remaining < 0 || depth > 80) return false;
    if (item === null || typeof item === 'string' || typeof item === 'boolean') return true;
    if (typeof item === 'number') return Number.isFinite(item);
    if (array(item)) return item.every((child) => json(child, depth + 1));
    return (
      record(item) &&
      Object.entries(item).every(
        ([key, child]) =>
          !['__proto__', 'constructor', 'prototype'].includes(key) && json(child, depth + 1),
      )
    );
  };
  const data = (item: unknown): item is Record<string, JsonValue> => record(item) && json(item);
  const strings = (item: unknown): item is Record<string, string> =>
    record(item) && Object.values(item).every(text);
  const source = (item: unknown): boolean =>
    record(item) &&
    ['fileName', 'pageId', 'pageName', 'exportedAt'].every((key) => text(item[key]));
  const modes = (item: unknown): boolean =>
    array(item) && item.every((mode) => record(mode) && text(mode['id']) && text(mode['name']));
  const contexts = (item: unknown): boolean =>
    array(item) &&
    item.length > 0 &&
    item.length <= FIGMA_LIMITS.contexts &&
    item.every(
      (context) =>
        record(context) &&
        text(context['id']) &&
        text(context['label']) &&
        strings(context['modes']),
    );
  const collections = (item: unknown): boolean =>
    array(item) &&
    item.length <= FIGMA_LIMITS.collections &&
    item.every(
      (collection) =>
        record(collection) &&
        ['id', 'name', 'key', 'defaultModeId'].every((key) => text(collection[key])) &&
        modes(collection['modes']),
    );
  const variables = (item: unknown): boolean =>
    array(item) &&
    item.length <= FIGMA_LIMITS.variables &&
    item.every(
      (variable) =>
        record(variable) &&
        ['id', 'name', 'collectionId', 'resolvedType', 'description', 'key'].every((key) =>
          text(variable[key]),
        ) &&
        data(variable['valuesByMode']) &&
        array(variable['scopes']) &&
        variable['scopes'].every(text) &&
        json(variable['codeSyntax']) &&
        typeof variable['hiddenFromPublishing'] === 'boolean',
    );
  const styles = (item: unknown): boolean =>
    array(item) &&
    item.length <= FIGMA_LIMITS.styles &&
    item.every(
      (style) =>
        record(style) &&
        ['id', 'name', 'type', 'description'].every((key) => text(style[key])) &&
        data(style['value']),
    );
  const components = (item: unknown): boolean =>
    array(item) &&
    item.length <= FIGMA_LIMITS.components &&
    item.every(
      (component) =>
        record(component) &&
        ['id', 'name', 'description'].every((key) => text(component[key])) &&
        ['COMPONENT', 'COMPONENT_SET'].includes(String(component['type'])) &&
        data(component['properties']) &&
        (component['previewPath'] === undefined || text(component['previewPath'])) &&
        array(component['bindings']) &&
        component['bindings'].length <= FIGMA_LIMITS.bindingsPerComponent &&
        component['bindings'].every(
          (binding) =>
            record(binding) &&
            ['nodeId', 'property', 'variableId'].every((key) => text(binding[key])),
        ),
    );
  const transfer = (item: unknown): item is IFigmaTransfer =>
    record(item) &&
    item['format'] === 'varynth-figma-transfer' &&
    item['version'] === 1 &&
    source(item['source']) &&
    contexts(item['contexts']) &&
    collections(item['collections']) &&
    variables(item['variables']) &&
    styles(item['styles']) &&
    components(item['components']) &&
    array(item['assets']) &&
    item['assets'].length <= FIGMA_LIMITS.previews &&
    item['assets'].every(
      (asset) =>
        record(asset) &&
        text(asset['path']) &&
        asset['mediaType'] === 'image/png' &&
        typeof asset['byteLength'] === 'number' &&
        Number.isInteger(asset['byteLength']) &&
        asset['byteLength'] > 0 &&
        asset['byteLength'] <= FIGMA_LIMITS.previewBytes,
    ) &&
    array(item['diagnostics']) &&
    item['diagnostics'].length <= 200 &&
    item['diagnostics'].every(
      (diagnostic) => record(diagnostic) && text(diagnostic['code']) && text(diagnostic['message']),
    ) &&
    data(item['extensions']);
  return (
    record(value) &&
    transfer(value['transfer']) &&
    array(value['assets']) &&
    value['assets'].length <= FIGMA_LIMITS.previews &&
    value['assets'].every(
      (asset) =>
        record(asset) &&
        text(asset['path']) &&
        /^assets\/previews\/component_[1-8]\.png$/u.test(asset['path']) &&
        asset['bytes'] instanceof Uint8Array &&
        asset['bytes'].length <= FIGMA_LIMITS.previewBytes,
    )
  );
}
