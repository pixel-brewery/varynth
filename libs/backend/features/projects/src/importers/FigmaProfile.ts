import { createHash } from 'node:crypto';
import {
  assertSafePath,
  createEmptyDocument,
  DesignDomainError,
  parseDesignDocument,
} from '../domain/index.js';
import type { DesignDiagnostic, DesignDocument, JsonObject, JsonValue } from '../domain/index.js';
import { readJson } from './ImportFiles.js';
import type { IImportFile } from './ImportTypes.js';
import { FIGMA_TRANSFER_LIMITS } from './FigmaTransferLimits.js';
import { FigmaTransferSchema, type FigmaTransfer } from './FigmaTransferSchema.js';

const object = (value: unknown): value is JsonObject =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const hash = (value: string): string =>
  createHash('sha256').update(value).digest('hex').slice(0, 12);
const name = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .slice(0, 32) || 'value';
const variablePath = (collection: string, variable: FigmaTransfer['variables'][number]): string =>
  [
    'figma',
    `c_${hash(collection)}`,
    'variables',
    ...variable.name
      .split('/')
      .slice(0, 8)
      .map(
        (segment, index, all) =>
          `${index === all.length - 1 ? 'v' : 'g'}_${name(segment)}${index === all.length - 1 ? `_${hash(variable.id)}` : ''}`,
      ),
  ].join('.');

function put(document: JsonObject, path: string, token: JsonObject): void {
  const segments = path.split('.');
  let group = document;
  for (const segment of segments.slice(0, -1)) {
    const existing = group[segment];
    if (existing !== undefined && (!object(existing) || '$value' in existing))
      throw new DesignDomainError('FIGMA_PATH_COLLISION', 'Figma token paths collided.');
    if (!object(existing)) group[segment] = {};
    group = group[segment] as JsonObject;
  }
  const leaf = segments.at(-1)!;
  if (group[leaf] !== undefined)
    throw new DesignDomainError('FIGMA_PATH_COLLISION', 'Figma token paths collided.');
  group[leaf] = token;
}

function color(value: JsonValue): JsonObject | null {
  if (!object(value)) return null;
  const r = value['r'];
  const g = value['g'];
  const b = value['b'];
  if (
    typeof r !== 'number' ||
    typeof g !== 'number' ||
    typeof b !== 'number' ||
    [r, g, b].some((channel) => channel < 0 || channel > 1)
  )
    return null;
  const alpha = value['a'] === undefined ? 1 : value['a'];
  if (typeof alpha !== 'number' || alpha < 0 || alpha > 1) return null;
  return { colorSpace: 'srgb', components: [r, g, b], alpha };
}

function validateAssets(files: IImportFile[], transfer: FigmaTransfer): void {
  let total = 0;
  for (const file of files) {
    total += file.bytes.byteLength;
    if (total > FIGMA_TRANSFER_LIMITS.totalBytes)
      throw new DesignDomainError(
        'FIGMA_TRANSFER_LIMIT',
        'The Figma transfer exceeds its expanded byte limit.',
      );
  }
  for (const asset of transfer.assets) {
    assertSafePath(asset.path);
    if (!/^assets\/previews\/[a-zA-Z0-9_-]+\.png$/u.test(asset.path))
      throw new DesignDomainError(
        'FIGMA_ASSET_INVALID',
        'Only project-local Figma PNG previews are supported.',
      );
    const file = files.find((entry) => entry.path === asset.path);
    if (
      !file ||
      file.bytes.byteLength !== asset.byteLength ||
      file.bytes.byteLength > FIGMA_TRANSFER_LIMITS.previewBytes
    )
      throw new DesignDomainError(
        'FIGMA_ASSET_MISSING',
        'A declared Figma preview is missing or exceeds its byte budget.',
      );
    if (file.mediaType !== undefined && file.mediaType !== 'image/png')
      throw new DesignDomainError(
        'FIGMA_ASSET_INVALID',
        'The declared Figma preview media type must be image/png.',
      );
    const bytes = file.bytes;
    if (
      ![137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte) ||
      String.fromCharCode(...bytes.slice(12, 16)) !== 'IHDR'
    )
      throw new DesignDomainError('FIGMA_ASSET_INVALID', 'The preview must have a PNG header.');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16);
    const height = view.getUint32(20);
    if (
      !width ||
      !height ||
      width > FIGMA_TRANSFER_LIMITS.previewPixels ||
      height > FIGMA_TRANSFER_LIMITS.previewPixels
    )
      throw new DesignDomainError('FIGMA_ASSET_LIMIT', 'The preview exceeds its pixel budget.');
  }
  for (const component of transfer.components)
    if (
      component.previewPath &&
      !transfer.assets.some((asset) => asset.path === component.previewPath)
    )
      throw new DesignDomainError(
        'FIGMA_ASSET_MISSING',
        'A component preview is not declared in the asset list.',
      );
}

/** Import a deliberately scoped file transfer. Figma data, assets and component code are never executed. */
export function importFigma(files: IImportFile[], diagnostics: DesignDiagnostic[]): DesignDocument {
  const manifests = files.filter((file) => file.path === 'varynth.figma.json');
  if (manifests.length !== 1)
    throw new DesignDomainError(
      'UNSUPPORTED_PROFILE',
      'Choose a Varynth Figma transfer with one root varynth.figma.json manifest.',
    );
  const manifest = manifests[0]!;
  if (manifest.bytes.byteLength > FIGMA_TRANSFER_LIMITS.manifestBytes)
    throw new DesignDomainError(
      'FIGMA_TRANSFER_LIMIT',
      'The Figma manifest exceeds its byte budget.',
    );
  const raw = readJson(manifest);
  if (raw['format'] !== 'varynth-figma-transfer')
    throw new DesignDomainError('UNSUPPORTED_PROFILE', 'This is not a Varynth Figma transfer.');
  if (raw['version'] !== 1)
    throw new DesignDomainError(
      'UNSUPPORTED_FIGMA_VERSION',
      'This Figma transfer version is unsupported.',
    );
  const result = FigmaTransferSchema.safeParse(raw);
  if (!result.success)
    throw new DesignDomainError(
      'INVALID_FIGMA_TRANSFER',
      'The Figma transfer manifest is invalid.',
    );
  const transfer = result.data;
  if (transfer.collections.some((collection) => collection['isExtension'] === true))
    throw new DesignDomainError(
      'UNSUPPORTED_PROFILE',
      'Extended Figma collections are not supported by transfer v1.',
    );
  validateAssets(files, transfer);
  if (
    files.some(
      (file) =>
        file.path !== manifest.path && !transfer.assets.some((asset) => asset.path === file.path),
    )
  )
    diagnostics.push({
      severity: 'warning',
      code: 'FIGMA_EXTRA_FILES_PRESERVED',
      message:
        'Additional files remain original data only. They are not imported as executable components or evaluated.',
    });
  const document = createEmptyDocument([{ id: 'default', label: 'Default', inputs: {} }]);
  document.tokenSets = [];
  const sets: JsonObject = {};
  const modifiers: JsonObject = {};
  const order: JsonValue[] = [];
  const collectionMap = new Map(transfer.collections.map((item) => [item.id, item]));
  const mappedVariables = new Map(
    transfer.variables
      .filter((variable) => ['COLOR', 'FLOAT'].includes(variable.resolvedType))
      .map((variable) => [variable.id, variable]),
  );
  const paths = new Map(
    [...mappedVariables].map(([id, variable]) => [
      id,
      variablePath(variable.collectionId, variable),
    ]),
  );
  for (const variable of transfer.variables)
    if (!mappedVariables.has(variable.id))
      diagnostics.push({
        severity: 'warning',
        code: 'FIGMA_VARIABLE_PRESERVED',
        message: `${variable.name}: ${variable.resolvedType} has no supported DTCG mapping and remains in the original transfer.`,
        path: manifest.path,
      });
  for (const collection of transfer.collections) {
    const axis = `collection_${hash(collection.id)}`;
    const choices: JsonObject = {};
    const selectedModes = [
      ...new Set(transfer.contexts.map((context) => context.modes[collection.id]!)),
    ];
    for (const modeId of selectedModes) {
      const mode = collection.modes.find((item) => item.id === modeId)!;
      const setId = `figma_${hash(collection.id)}_${hash(modeId)}`;
      const tokenDocument: JsonObject = {};
      for (const variable of transfer.variables.filter(
        (item) => item.collectionId === collection.id && mappedVariables.has(item.id),
      )) {
        const value = variable.valuesByMode[modeId];
        let mapped: JsonValue | null = null;
        if (
          object(value) &&
          value['type'] === 'VARIABLE_ALIAS' &&
          typeof value['id'] === 'string'
        ) {
          const target = mappedVariables.get(value['id']);
          if (!target || target.resolvedType !== variable.resolvedType) {
            diagnostics.push({
              severity: 'warning',
              code: 'FIGMA_ALIAS_UNMAPPED',
              message: `${variable.name}: alias ${value['id']} is not a selected variable of the same supported type. Its raw definition is preserved; no token value was invented.`,
            });
            continue;
          }
          mapped = `{${paths.get(target.id)!}}`;
        } else if (variable.resolvedType === 'COLOR' && value !== undefined) mapped = color(value);
        else if (
          variable.resolvedType === 'FLOAT' &&
          typeof value === 'number' &&
          Number.isFinite(value)
        )
          mapped = value;
        if (mapped === null) {
          diagnostics.push({
            severity: 'error',
            code: 'FIGMA_VALUE_INVALID',
            message: `${variable.name}: a selected mode has no valid value for its declared type.`,
          });
          continue;
        }
        put(tokenDocument, paths.get(variable.id)!, {
          $type: variable.resolvedType === 'COLOR' ? 'color' : 'number',
          $value: mapped,
          $description: variable.description ?? variable.name,
          $extensions: {
            'dev.varynth.figma': {
              variableId: variable.id,
              collectionId: collection.id,
              modeId,
              originalName: variable.name,
            },
          },
        });
      }
      const path = `tokens/figma/${setId}.tokens.json`;
      document.tokenSets.push({
        id: setId,
        name: `${collection.name} / ${mode.name}`.slice(0, 160),
        path,
        document: tokenDocument,
      });
      sets[setId] = { sources: [{ $ref: path }] };
      // Modifier contexts contain token sources, not the enclosing named-set wrapper.
      choices[`mode_${hash(modeId)}`] = [{ $ref: path }];
    }
    modifiers[axis] = { contexts: choices, default: `mode_${hash(selectedModes[0]!)}` };
    order.push({ $ref: `#/modifiers/${axis}` });
  }
  const styleDocument: JsonObject = {};
  for (const style of transfer.styles) {
    const paints = style.value['paints'];
    const paint = Array.isArray(paints) && paints.length === 1 ? paints[0] : undefined;
    if (
      style.type !== 'PAINT' ||
      !object(paint) ||
      paint['type'] !== 'SOLID' ||
      paint['visible'] === false ||
      !object(paint['color']) ||
      (paint['blendMode'] !== undefined && paint['blendMode'] !== 'NORMAL')
    ) {
      diagnostics.push({
        severity: 'warning',
        code: 'FIGMA_STYLE_PRESERVED',
        message: `${style.name}: this ${style.type} style remains raw data; only single solid paint styles are mapped.`,
      });
      continue;
    }
    const bound = object(paint['boundVariables']) ? paint['boundVariables']['color'] : undefined;
    let value: JsonValue | null;
    if (object(bound) && typeof bound['id'] === 'string') {
      const target = mappedVariables.get(bound['id']);
      if (
        !target ||
        target.resolvedType !== 'COLOR' ||
        (paint['opacity'] !== undefined && paint['opacity'] !== 1)
      ) {
        diagnostics.push({
          severity: 'warning',
          code: 'FIGMA_STYLE_BINDING_UNMAPPED',
          message: `${style.name}: a paint binding/opacity cannot be represented without changing its meaning. The style is preserved as raw data.`,
        });
        continue;
      }
      value = `{${paths.get(target.id)!}}`;
    } else
      value = color({
        ...paint['color'],
        a: paint['opacity'] === undefined ? 1 : paint['opacity'],
      });
    if (value === null) {
      diagnostics.push({
        severity: 'error',
        code: 'FIGMA_PAINT_INVALID',
        message: `${style.name}: solid paint channels are invalid.`,
      });
      continue;
    }
    put(styleDocument, `figma.styles.s_${name(style.name)}_${hash(style.id)}`, {
      $type: 'color',
      $value: value,
      $description: style.description ?? style.name,
      $extensions: { 'dev.varynth.figma': { styleId: style.id, originalName: style.name } },
    });
  }
  document.tokenSets.unshift({
    id: 'figma_styles',
    name: 'Figma styles',
    path: 'tokens/figma/styles.tokens.json',
    document: styleDocument,
  });
  sets['figma_styles'] = { sources: [{ $ref: 'tokens/figma/styles.tokens.json' }] };
  document.resolver = {
    version: '2025.10',
    sets,
    modifiers,
    resolutionOrder: [{ $ref: '#/sets/figma_styles' }, ...order],
  };
  document.contexts = transfer.contexts.map((context, index) => ({
    id: `figma-context-${index + 1}`,
    label: context.label,
    inputs: Object.fromEntries(
      [...collectionMap.keys()].map((collectionId) => [
        `collection_${hash(collectionId)}`,
        `mode_${hash(context.modes[collectionId]!)}`,
      ]),
    ),
  }));
  document.components = transfer.components.map((component) => {
    const bindings: DesignDocument['components'][number]['bindings'] = [];
    for (const binding of component.bindings) {
      const path = paths.get(binding.variableId);
      if (!path) {
        diagnostics.push({
          severity: 'warning',
          code: 'FIGMA_COMPONENT_BINDING_UNMAPPED',
          message: `${component.name}: binding ${binding.property} references an unselected or unsupported variable. Its original binding is preserved.`,
        });
        continue;
      }
      bindings.push({
        property: `${binding.nodeId}:${binding.property}`.slice(0, 160),
        tokenPath: path,
      });
    }
    return {
      id: `figma-component-${hash(component.id)}`,
      name: component.name,
      ...(component.description ? { description: component.description } : {}),
      metadata: {
        figmaId: component.id,
        type: component.type,
        properties: component.properties,
        ...(component.previewPath ? { previewPath: component.previewPath } : {}),
      },
      bindings,
    };
  });
  for (const warning of transfer.diagnostics)
    diagnostics.push({
      severity: 'warning',
      code: `FIGMA_EXPORT_${warning.code}`.slice(0, 100),
      message: warning.message,
    });
  if (transfer.variables.some((variable) => variable.resolvedType === 'FLOAT'))
    diagnostics.push({
      severity: 'warning',
      code: 'FIGMA_NUMBER_UNITLESS',
      message:
        'Figma FLOAT variables are imported as unitless DTCG numbers. Pixel, duration or typography units were not inferred from scopes or names.',
    });
  document.extensions['dev.varynth.figma'] = {
    manifestPath: manifest.path,
    transfer: raw,
    variablePaths: Object.fromEntries(paths),
  };
  return parseDesignDocument(document);
}
