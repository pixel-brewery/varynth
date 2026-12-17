import {
  assertSafePath,
  createEmptyDocument,
  DesignDomainError,
  parseDesignDocument,
} from '../domain/index.js';
import type {
  DesignDiagnostic,
  DesignDocument,
  DocumentContext,
  JsonObject,
  JsonValue,
} from '../domain/index.js';
import { readJson, readText } from './ImportFiles.js';
import type { IImportFile } from './ImportTypes.js';
import { colorValue } from './TokenProfiles.js';
import {
  addClaudeStructuredInventory,
  CLAUDE_STRUCTURED_METADATA_KEY as metadataKey,
} from './ClaudeStructuredInventory.js';

const maximumRecords = 20_000;
const object = (value: JsonValue | undefined): value is JsonObject =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const fail = (message: string): never => {
  throw new DesignDomainError('INVALID_CLAUDE_STRUCTURED', message);
};

interface ILiteral {
  type: string;
  value: JsonValue;
}
interface IDimension {
  value: number;
  unit: 'px' | 'rem';
}
interface IStructuredSource {
  file: IImportFile;
  tokens: JsonObject;
  prefix: string;
}
interface IMapping {
  source: IStructuredSource;
  base: JsonObject;
  themes: Map<string, JsonObject>;
  rawValues: number;
  incompleteTypography: number;
}

function records(
  value: JsonValue | undefined,
  field: string,
  maximum = maximumRecords,
): JsonObject[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > maximum || !value.every(object))
    return fail(`The structured Claude ${field} inventory is invalid or exceeds its limit.`);
  return value;
}

function key(value: JsonValue | undefined, field: string): string {
  if (
    typeof value !== 'string' ||
    !value ||
    value.length > 160 ||
    value.startsWith('$') ||
    // eslint-disable-next-line no-control-regex -- Control bytes are rejected from external input.
    /[.{}/\\\u0000-\u001f]/.test(value) ||
    ['__proto__', 'prototype', 'constructor'].includes(value)
  ) {
    return fail(`A structured Claude ${field} requires a safe, bounded name.`);
  }
  return value;
}

function put(target: JsonObject, name: string, value: JsonObject): void {
  if (Object.hasOwn(target, name))
    return fail('The structured Claude inventory contains duplicate token names.');
  target[name] = value;
}

function group(target: JsonObject, name: string): JsonObject {
  if (!Object.hasOwn(target, name)) target[name] = {};
  const value = target[name];
  if (!object(value) || Object.hasOwn(value, '$value'))
    return fail('The structured Claude token groups conflict.');
  return value;
}

function dimension(value: JsonValue | undefined): IDimension | undefined {
  if (typeof value !== 'string') return undefined;
  const match = /^(-?(?:\d+(?:\.\d+)?|\.\d+))(px|rem)$/.exec(value.trim());
  const amount = match ? Number(match[1]) : Number.NaN;
  return match && Number.isFinite(amount)
    ? { value: amount, unit: match[2] as IDimension['unit'] }
    : undefined;
}

function fontFamilies(value: JsonValue | undefined): string[] | undefined {
  if (Array.isArray(value))
    return value.length &&
      value.every((part): part is string => typeof part === 'string' && !!part.trim())
      ? value
      : undefined;
  if (typeof value !== 'string') return undefined;
  const families = value.split(',').map((part) => part.trim());
  // eslint-disable-next-line no-control-regex -- Control bytes are rejected from external input.
  const literal = /^(?:'[^'"\\\u0000-\u001f]+'|"[^'"\\\u0000-\u001f]+"|[a-zA-Z_][a-zA-Z\d_ -]*)$/;
  if (!families.length || families.some((part) => !literal.test(part))) return undefined;
  return families.map((part) => (/^['"]/.test(part) ? part.slice(1, -1) : part));
}

function fontWeight(value: JsonValue | undefined): number | undefined {
  const weight =
    value === 'normal'
      ? 400
      : value === 'bold'
        ? 700
        : typeof value === 'number' || (typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value))
          ? Number(value)
          : Number.NaN;
  return Number.isFinite(weight) && weight >= 1 && weight <= 1_000 ? weight : undefined;
}

function raw(value: JsonValue, mapping: IMapping): ILiteral {
  mapping.rawValues++;
  return { type: 'string', value: typeof value === 'string' ? value : JSON.stringify(value) };
}

function literal(category: string, value: JsonValue, mapping: IMapping): ILiteral {
  if (category === 'color') {
    const color = colorValue(value);
    if (
      object(color) &&
      color['colorSpace'] === 'srgb' &&
      Array.isArray(color['components']) &&
      color['components'].length === 3 &&
      color['components'].every(
        (part) => typeof part === 'number' && Number.isFinite(part) && part >= 0 && part <= 1,
      ) &&
      (color['alpha'] === undefined ||
        (typeof color['alpha'] === 'number' &&
          Number.isFinite(color['alpha']) &&
          color['alpha'] >= 0 &&
          color['alpha'] <= 1))
    ) {
      return { type: 'color', value: color };
    }
  }
  if (['spacing', 'radius', 'thickness'].includes(category)) {
    const size = dimension(value);
    if (size) return { type: 'dimension', value: { ...size } };
  }
  if (category === 'duration' && typeof value === 'string') {
    const match = /^(\d+(?:\.\d+)?|\.\d+)(ms|s)$/.exec(value.trim());
    if (match && Number.isFinite(Number(match[1])))
      return { type: 'duration', value: { value: Number(match[1]), unit: match[2]! } };
  }
  return raw(value, mapping);
}

function token(
  value: ILiteral,
  source: JsonObject,
  mapping: IMapping,
  category: string,
): JsonObject {
  return {
    $type: value.type,
    $value: value.value,
    ...(typeof source['usage'] === 'string' ? { $description: source['usage'] } : {}),
    $extensions: {
      [metadataKey]: { sourcePath: mapping.source.file.path, category, original: source },
    },
  };
}

function addFoundations(mapping: IMapping): void {
  for (const category of [
    'color',
    'spacing',
    'radius',
    'shadow',
    'thickness',
    'duration',
    'gradient',
  ]) {
    const section = mapping.source.tokens[category];
    if (section === undefined) continue;
    if (!object(section)) return fail(`The structured Claude ${category} group is invalid.`);
    const names = new Set<string>();
    for (const row of records(section['tokens'], `${category} token`)) {
      const name = key(row['name'], 'token');
      if (names.has(name))
        return fail('The structured Claude inventory contains duplicate token names.');
      names.add(name);
      const value = row['value'];
      if (value === undefined) return fail('A structured Claude token has no value.');
      const themed =
        object(value) && [...mapping.themes.keys()].some((theme) => Object.hasOwn(value, theme));
      if (themed) {
        for (const [theme, target] of mapping.themes) {
          if (!Object.hasOwn(value, theme))
            return fail('A structured Claude token is missing a declared theme value.');
          put(
            group(target, category),
            name,
            token(literal(category, value[theme]!, mapping), row, mapping, category),
          );
        }
      } else
        put(
          group(mapping.base, category),
          name,
          token(literal(category, value, mapping), row, mapping, category),
        );
    }
  }
}

function addStyle(
  style: JsonObject,
  family: string[] | undefined,
  target: JsonObject,
  mapping: IMapping,
): void {
  const size = dimension(style['fontSize']);
  const line = dimension(style['lineHeight']);
  const weight = fontWeight(style['fontWeight']);
  const letter = dimension(style['letterSpacing']);
  const em =
    typeof style['letterSpacing'] === 'string'
      ? /^(-?(?:\d+(?:\.\d+)?|\.\d+))em$/.exec(style['letterSpacing'].trim())
      : null;
  const spacing =
    letter ??
    (em && size && Number.isFinite(Number(em[1]))
      ? { value: Number(em[1]) * size.value, unit: size.unit }
      : undefined);
  const lineHeight =
    typeof style['lineHeight'] === 'number' &&
    Number.isFinite(style['lineHeight']) &&
    style['lineHeight'] >= 0
      ? style['lineHeight']
      : line && size && size.value > 0 && line.unit === size.unit && line.value >= 0
        ? line.value / size.value
        : undefined;
  const properties: Record<string, ILiteral | undefined> = {
    fontFamily: family ? { type: 'fontFamily', value: family } : undefined,
    fontSize: size ? { type: 'dimension', value: { ...size } } : undefined,
    fontWeight: weight === undefined ? undefined : { type: 'fontWeight', value: weight },
    lineHeight: line
      ? { type: 'dimension', value: { ...line } }
      : lineHeight === undefined
        ? undefined
        : { type: 'number', value: lineHeight },
    letterSpacing: spacing ? { type: 'dimension', value: { ...spacing } } : undefined,
  };
  for (const [name, value] of Object.entries(properties)) {
    if (value) put(target, name, token(value, style, mapping, 'type'));
    else if (style[name] !== undefined)
      put(target, name, token(raw(style[name]!, mapping), style, mapping, 'type'));
  }
  // Missing fields stay missing. A complete DTCG typography value is never padded with defaults.
  if (
    family &&
    size &&
    size.value > 0 &&
    weight !== undefined &&
    lineHeight !== undefined &&
    spacing
  ) {
    put(
      target,
      'typography',
      token(
        {
          type: 'typography',
          value: {
            fontFamily: family,
            fontSize: { ...size },
            fontWeight: weight,
            lineHeight,
            letterSpacing: { ...spacing },
          },
        },
        style,
        mapping,
        'type',
      ),
    );
  }
}

function addTypography(mapping: IMapping): void {
  const type = mapping.source.tokens['type'];
  if (type === undefined) return;
  if (!object(type)) return fail('The structured Claude typography group is invalid.');
  const families = type['families'];
  if (families !== undefined && !object(families))
    return fail('The structured Claude font families are invalid.');
  const knownFamilies = new Map<string, string[]>();
  const target = group(mapping.base, 'type');
  for (const [name, source] of Object.entries(families ?? {})) {
    const family = fontFamilies(source);
    if (family) knownFamilies.set(name, family);
    put(
      group(target, 'families'),
      key(name, 'font family'),
      token(
        family ? { type: 'fontFamily', value: family } : raw(source, mapping),
        { name, value: source },
        mapping,
        'type',
      ),
    );
  }
  const names = new Set<string>();
  for (const row of records(type['groups'], 'type group', 256)) {
    const name = key(row['name'], 'type group');
    if (names.has(name))
      return fail('The structured Claude inventory contains duplicate type groups.');
    names.add(name);
    const styles = group(group(target, 'groups'), name);
    for (const style of records(row['styles'], 'type style')) {
      const styleName = key(style['name'], 'type style');
      const properties: JsonObject = {};
      const familyName = style['family'] ?? row['family'];
      const family = typeof familyName === 'string' ? knownFamilies.get(familyName) : undefined;
      addStyle(style, family, properties, mapping);
      if (!Object.hasOwn(properties, 'typography')) mapping.incompleteTypography++;
      put(styles, styleName, properties);
    }
  }
}

function identify(files: readonly IImportFile[]): IStructuredSource | undefined {
  const sources: IStructuredSource[] = [];
  for (const file of files.filter((entry) => /(?:^|\/)tokens\.json$/i.test(entry.path))) {
    const tokens = readJson(file);
    if (
      tokens['version'] !== 1 ||
      !object(tokens['color']) ||
      !Array.isArray(tokens['color']['themes']) ||
      !Array.isArray(tokens['color']['tokens'])
    )
      continue;
    const prefix = file.path.slice(0, -'tokens.json'.length);
    if (typeof tokens['name'] !== 'string' || !tokens['name']) {
      const nativeFile = files.find((entry) => entry.path === `${prefix}design-system.json`);
      const native = nativeFile ? readJson(nativeFile) : undefined;
      if (!native || native['v'] !== 3 || typeof native['title'] !== 'string' || !native['title'])
        continue;
    }
    sources.push({ file, tokens, prefix });
  }
  if (sources.length > 1)
    return fail('Choose one structured Claude design-system package at a time.');
  return sources[0];
}

function contexts(source: IStructuredSource): DocumentContext[] {
  const themes = records((source.tokens['color'] as JsonObject)['themes'], 'theme', 128);
  if (!themes.length)
    return fail('A structured Claude package requires at least one declared theme.');
  const used = new Set<string>();
  return themes.map((theme) => {
    const id = key(theme['id'], 'theme');
    if (used.has(id)) return fail('The structured Claude package has duplicate themes.');
    used.add(id);
    if (typeof theme['name'] !== 'string' || !theme['name'] || theme['name'].length > 160)
      return fail('A structured Claude theme requires a bounded display name.');
    return { id, label: theme['name'], inputs: { theme: id } };
  });
}

/** Map structured tokens v1 with UI manifests or native design-system v3 inventories as inert data. */
export function importClaudeStructured(
  files: IImportFile[],
  diagnostics: DesignDiagnostic[],
): DesignDocument | undefined {
  const source = identify(files);
  if (!source) return undefined;
  const selected = new Map<string, IImportFile>();
  for (const file of files) {
    assertSafePath(file.path);
    if (selected.has(file.path))
      return fail('The structured Claude package has duplicate source paths.');
    selected.set(file.path, file);
  }
  const declaredContexts = contexts(source);
  const mapping: IMapping = {
    source,
    base: {},
    themes: new Map(declaredContexts.map((context) => [context.id, {}])),
    rawValues: 0,
    incompleteTypography: 0,
  };
  addFoundations(mapping);
  addTypography(mapping);
  const document = createEmptyDocument(declaredContexts);
  document.tokenSets = [
    {
      id: 'claude-base',
      name: 'Base',
      path: 'tokens/claude-base.tokens.json',
      document: mapping.base,
    },
  ];
  const themeSources: JsonObject = {};
  for (const [index, [theme, values]] of [...mapping.themes].entries()) {
    const path = `tokens/claude-theme-${index + 1}.tokens.json`;
    document.tokenSets.push({
      id: `claude-theme-${index + 1}`,
      name: declaredContexts[index]!.label,
      path,
      document: values,
    });
    themeSources[theme] = [{ $ref: path }];
  }
  document.resolver = {
    version: '2025.10',
    sets: { base: { sources: [{ $ref: document.tokenSets[0]!.path }] } },
    modifiers: { theme: { contexts: themeSources, default: declaredContexts[0]!.id } },
    resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }],
  };
  const metadata: JsonObject = {
    profileVersion: 1,
    tokensSource: source.file.path,
    tokens: source.tokens,
  };
  for (const file of files.filter(
    (entry) => entry.path.startsWith(source.prefix) && /\.md$/i.test(entry.path),
  )) {
    const markdown = readText(file.bytes);
    document.documents.push({
      id: `claude-document-${document.documents.length + 1}`,
      title: (/^#\s+(.+)$/m.exec(markdown)?.[1] ?? file.path).slice(0, 300),
      markdown,
    });
  }
  addClaudeStructuredInventory(document, source.prefix, selected, metadata, diagnostics);
  document.extensions[metadataKey] = metadata;
  diagnostics.push({
    severity: 'warning',
    code: 'CLAUDE_STRUCTURED_PROFILE',
    path: source.file.path,
    message:
      'Mapped the observed structured Claude token profile and its declared themes. Component documentation is linked only when included; declared-only records are marked explicitly. Source bundles, HTML and font declarations were not executed or loaded.',
  });
  if (mapping.rawValues)
    diagnostics.push({
      severity: 'warning',
      code: 'CLAUDE_STRUCTURED_RAW_VALUES',
      path: source.file.path,
      message: `${mapping.rawValues} values remain literal strings. CSS shadows, gradients and unsupported expressions were not assigned invented DTCG semantic values.`,
    });
  if (mapping.incompleteTypography)
    diagnostics.push({
      severity: 'warning',
      code: 'CLAUDE_STRUCTURED_INCOMPLETE_TYPOGRAPHY',
      path: source.file.path,
      message: `${mapping.incompleteTypography} typography styles lack a complete supported literal definition. Their declared properties remain separate tokens; missing values were not invented.`,
    });
  return parseDesignDocument(document);
}
