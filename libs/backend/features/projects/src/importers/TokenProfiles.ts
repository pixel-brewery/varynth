import { createEmptyDocument, DesignDomainError, parseDesignDocument } from '../domain/index.js';
import type {
  DesignDocument,
  DesignDiagnostic,
  DocumentContext,
  JsonObject,
  JsonValue,
} from '../domain/index.js';
import { readJson, readText } from './ImportFiles.js';
import type { IImportFile } from './ImportTypes.js';

const object = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const slug = (value: string, fallback: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z\d-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120) || fallback;

function containsToken(value: JsonValue, legacy = false): boolean {
  if (!object(value)) return false;
  if (
    Object.hasOwn(value, '$value') ||
    (legacy && Object.hasOwn(value, 'value') && typeof value['type'] === 'string')
  )
    return true;
  return Object.entries(value).some(
    ([key, entry]) => !key.startsWith('$') && containsToken(entry, legacy),
  );
}

function contextsFor(resolver: JsonObject): DocumentContext[] {
  const axes = new Map<string, string[]>();
  if (object(resolver['modifiers'])) {
    for (const [name, modifier] of Object.entries(resolver['modifiers'])) {
      if (object(modifier) && object(modifier['contexts']))
        axes.set(name, Object.keys(modifier['contexts']));
    }
  }
  for (const entry of Array.isArray(resolver['resolutionOrder'])
    ? resolver['resolutionOrder']
    : []) {
    if (object(entry) && typeof entry['name'] === 'string' && object(entry['contexts']))
      axes.set(entry['name'], Object.keys(entry['contexts']));
  }
  let inputs: Record<string, string>[] = [{}];
  for (const [axis, choices] of axes) {
    if (!choices.length || inputs.length * choices.length > 128)
      throw new DesignDomainError(
        'CONTEXT_LIMIT',
        'The resolver has too many or empty context combinations.',
      );
    inputs = inputs.flatMap((current) => choices.map((choice) => ({ ...current, [axis]: choice })));
  }
  const used = new Set<string>();
  return inputs.map((entry, index) => {
    const values = Object.values(entry);
    let id = slug(values.join('-'), 'default');
    if (used.has(id)) id = `${id}-${index + 1}`;
    used.add(id);
    return { id, label: values.join(' / ') || 'Default', inputs: entry };
  });
}

/** DTCG JSON files and an optional actual 2025.10 resolver; no format inference from CSS. */
export function importDtcg(files: IImportFile[], diagnostics: DesignDiagnostic[]): DesignDocument {
  const json = files
    .filter((file) => /\.json$/i.test(file.path))
    .map((file) => ({ file, document: readJson(file) }));
  const resolvers = json.filter(
    (entry) =>
      entry.document['version'] === '2025.10' && Array.isArray(entry.document['resolutionOrder']),
  );
  if (resolvers.length > 1)
    throw new DesignDomainError(
      'AMBIGUOUS_RESOLVER',
      'Choose a package with one resolver entry point.',
    );
  const tokenFiles = json.filter(
    (entry) =>
      !resolvers.includes(entry) &&
      (containsToken(entry.document) || Object.keys(entry.document).length === 0),
  );
  if (!tokenFiles.length && !resolvers.length)
    throw new DesignDomainError(
      'UNSUPPORTED_PROFILE',
      'No supported DTCG token document or resolver was found.',
    );
  const tokenSets = tokenFiles.map(({ file, document }, index) => ({
    id: `set-${index + 1}`,
    name: file.path.replace(/\.json$/i, ''),
    path: file.path,
    document,
  }));
  const document = createEmptyDocument([{ id: 'default', label: 'Default', inputs: {} }]);
  document.tokenSets = tokenSets;
  if (resolvers[0]) {
    document.resolver = resolvers[0].document;
    document.contexts = contextsFor(document.resolver);
    document.extensions['dev.varynth'] = { resolverPath: resolvers[0].file.path };
  } else {
    document.resolver = {
      version: '2025.10',
      sets: Object.fromEntries(tokenSets.map((set) => [set.id, { sources: [{ $ref: set.path }] }])),
      resolutionOrder: tokenSets.map((set) => ({ $ref: `#/sets/${set.id}` })),
    };
  }
  const ignored = json.filter((entry) => !tokenFiles.includes(entry) && !resolvers.includes(entry));
  for (const entry of ignored)
    diagnostics.push({
      severity: 'warning',
      code: 'SOURCE_PRESERVED',
      message: `File ${entry.file.path} was preserved without treating it as a token set.`,
      path: entry.file.path,
    });
  return parseDesignDocument(document);
}

/** Explicit legacy color conversion; unsupported expressions stay visible as diagnostics. */
export function colorValue(value: JsonValue): JsonValue {
  if (object(value) || typeof value !== 'string' || /^\{[^}]+\}$/.test(value)) return value;
  if (value === 'transparent') return { colorSpace: 'srgb', components: [0, 0, 0], alpha: 0 };
  const match = /^#([a-f\d]{3}|[a-f\d]{4}|[a-f\d]{6}|[a-f\d]{8})$/i.exec(value);
  if (match) {
    let hex = match[1]!;
    if (hex.length < 5) hex = [...hex].map((part) => part + part).join('');
    return {
      colorSpace: 'srgb',
      components: [0, 2, 4].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255),
      alpha: hex.length === 8 ? Number.parseInt(hex.slice(6, 8), 16) / 255 : 1,
    };
  }
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/.exec(
    value,
  );
  if (rgb)
    return {
      colorSpace: 'srgb',
      components: [rgb[1], rgb[2], rgb[3]].map((part) => Number(part) / 255),
      alpha: rgb[4] === undefined ? 1 : Number(rgb[4]),
    };
  return value;
}

function legacyValue(type: string, value: JsonValue): JsonValue {
  if (typeof value === 'string' && /^\{[^}]+\}$/.test(value)) return value;
  if (type === 'color') return colorValue(value);
  if (type === 'dimension' && (typeof value === 'number' || typeof value === 'string')) {
    const match = /^(-?(?:\d+(?:\.\d+)?|\.\d+))(px|rem)?$/.exec(String(value));
    if (match) return { value: Number(match[1]), unit: match[2] ?? 'px' };
  }
  if (
    (type === 'number' || type === 'fontWeight') &&
    typeof value === 'string' &&
    /^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)
  )
    return Number(value);
  return value;
}

function normalizeStudio(value: JsonObject): JsonObject {
  if (Object.hasOwn(value, '$value') || Object.hasOwn(value, 'value')) {
    const originalType = String(value['$type'] ?? value['type'] ?? '');
    const type =
      (
        {
          spacing: 'dimension',
          sizing: 'dimension',
          borderRadius: 'dimension',
          borderWidth: 'dimension',
          fontSizes: 'dimension',
          fontWeights: 'fontWeight',
          opacity: 'number',
        } as Record<string, string>
      )[originalType] ?? originalType;
    const result: JsonObject = {};
    for (const [key, entry] of Object.entries(value))
      if (!['value', 'type', 'description', '$value', '$type'].includes(key)) result[key] = entry;
    if (value['description'] !== undefined && result['$description'] === undefined)
      result['$description'] = value['description'];
    if (type) result['$type'] = type;
    result['$value'] = legacyValue(type, value['$value'] ?? value['value']!);
    const legacyProperties = Object.fromEntries(
      Object.entries(value).filter(
        ([key]) =>
          ![
            'value',
            'type',
            'description',
            '$value',
            '$type',
            '$description',
            '$extensions',
          ].includes(key),
      ),
    );
    if (Object.keys(legacyProperties).length || type !== originalType) {
      result['$extensions'] = {
        ...(object(result['$extensions']) ? result['$extensions'] : {}),
        'studio.tokens.import': { originalType, properties: legacyProperties },
      };
      for (const key of Object.keys(legacyProperties)) if (!key.startsWith('$')) delete result[key];
    }
    return result;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      !key.startsWith('$') && object(entry) ? normalizeStudio(entry) : entry,
    ]),
  );
}

/** Tokens Studio single/multi-file JSON with preserved $themes/$metadata. */
export function importTokensStudio(
  files: IImportFile[],
  diagnostics: DesignDiagnostic[],
): DesignDocument {
  let themes: JsonValue[] = [];
  let metadata: JsonObject = {};
  const sets = new Map<string, JsonObject>();
  for (const file of files.filter((entry) => /\.json$/i.test(entry.path))) {
    if (/(?:^|\/)\$themes\.json$/i.test(file.path)) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(readText(file.bytes));
      } catch {
        throw new DesignDomainError(
          'INVALID_JSON',
          'The Tokens Studio theme file is invalid JSON.',
        );
      }
      if (!Array.isArray(parsed))
        throw new DesignDomainError('INVALID_THEME', 'Tokens Studio themes must be an array.');
      themes = parsed as JsonValue[];
      continue;
    }
    const parsed = readJson(file);
    if (/(?:^|\/)\$metadata\.json$/i.test(file.path)) {
      metadata = parsed;
      continue;
    }
    if (Array.isArray(parsed['$themes'])) themes = parsed['$themes'];
    if (object(parsed['$metadata'])) metadata = parsed['$metadata'];
    if (containsToken(parsed, true)) {
      const entries = Object.entries(parsed).filter(([key]) => !key.startsWith('$'));
      const singleFileSets =
        entries.length > 0 &&
        entries.every(
          ([, entry]) =>
            object(entry) &&
            containsToken(entry, true) &&
            !Object.hasOwn(entry, 'value') &&
            !Object.hasOwn(entry, '$value'),
        ) &&
        (Object.hasOwn(parsed, '$themes') || Object.hasOwn(parsed, '$metadata'));
      if (singleFileSets) {
        for (const [name, entry] of entries) sets.set(name, normalizeStudio(entry as JsonObject));
      } else sets.set(file.path.replace(/\.json$/i, ''), normalizeStudio(parsed));
    }
  }
  if (!sets.size)
    throw new DesignDomainError(
      'UNSUPPORTED_PROFILE',
      'No supported Tokens Studio token sets were found.',
    );
  const declaredOrder = Array.isArray(metadata['tokenSetOrder'])
    ? metadata['tokenSetOrder'].filter((entry): entry is string => typeof entry === 'string')
    : [];
  const names = [...new Set([...declaredOrder.filter((name) => sets.has(name)), ...sets.keys()])];
  const tokenSets = names.map((name, index) => ({
    id: `set-${index + 1}`,
    name,
    path: `tokens/studio-${index + 1}.tokens.json`,
    document: sets.get(name)!,
  }));
  const sourceFor = (selected: string[]): JsonValue[] =>
    tokenSets.filter((set) => selected.includes(set.name)).map((set) => ({ $ref: set.path }));
  const document = createEmptyDocument([{ id: 'default', label: 'Default', inputs: {} }]);
  document.tokenSets = tokenSets;
  document.extensions['studio.tokens'] = { themes, metadata };
  if (!themes.length)
    document.resolver = {
      version: '2025.10',
      resolutionOrder: [{ name: 'all', sources: sourceFor(names) }],
    };
  else {
    const groups = new Map<string, JsonObject[]>();
    for (const theme of themes) {
      if (
        !object(theme) ||
        typeof theme['name'] !== 'string' ||
        !object(theme['selectedTokenSets'])
      )
        throw new DesignDomainError(
          'INVALID_THEME',
          'Each theme requires a name and selectedTokenSets.',
        );
      const group = typeof theme['group'] === 'string' ? theme['group'] : 'theme';
      groups.set(group, [...(groups.get(group) ?? []), theme]);
    }
    let combinations: JsonObject[][] = [[]];
    for (const group of groups.values()) {
      if (combinations.length * group.length > 128)
        throw new DesignDomainError(
          'CONTEXT_LIMIT',
          'There are too many Tokens Studio theme combinations.',
        );
      combinations = combinations.flatMap((combination) =>
        group.map((theme) => [...combination, theme]),
      );
    }
    const contextSources: JsonObject = {};
    document.contexts = combinations.map((combination, index) => {
      const label = combination.map((theme) => String(theme['name'])).join(' / ');
      const id = `${slug(label, 'theme')}-${index + 1}`;
      const selected = new Set<string>();
      for (const theme of combination)
        for (const [name, status] of Object.entries(theme['selectedTokenSets'] as JsonObject)) {
          if (!['enabled', 'source', 'disabled'].includes(String(status)))
            throw new DesignDomainError('INVALID_THEME', 'Unknown Tokens Studio set status.');
          if (status !== 'disabled') {
            if (!sets.has(name))
              throw new DesignDomainError(
                'SOURCE_NOT_FOUND',
                `Theme references missing token set ${name}.`,
              );
            selected.add(name);
            if (status === 'source')
              diagnostics.push({
                severity: 'warning',
                code: 'SOURCE_SET_VISIBILITY',
                message: `Source-only set ${name} participates in resolution; its original visibility metadata is preserved.`,
              });
          }
        }
      contextSources[id] = sourceFor([...selected]);
      return { id, label, inputs: { theme: id } };
    });
    document.resolver = {
      version: '2025.10',
      modifiers: { theme: { contexts: contextSources, default: document.contexts[0]!.id } },
      resolutionOrder: [{ $ref: '#/modifiers/theme' }],
    };
  }
  return parseDesignDocument(document);
}

/** The recognized mosaik-design-md profile is a limited projection, not a library import. */
export function importMosaikMarkdown(
  files: IImportFile[],
  diagnostics: DesignDiagnostic[],
): DesignDocument {
  const design = files.find((file) => /(?:^|\/)DESIGN\.md$/i.test(file.path));
  if (!design || !readText(design.bytes).includes('mosaik-design-md'))
    throw new DesignDomainError(
      'UNSUPPORTED_PROFILE',
      'A generated mosaik-design-md DESIGN.md profile is required.',
    );
  const text = readText(design.bytes);
  const document = createEmptyDocument([
    { id: 'documented', label: 'Documented mode', inputs: {} },
  ]);
  const tokens: JsonObject = {};
  let section = '';
  for (const line of text.split('\n')) {
    const heading = /^([a-zA-Z]+):\s*$/.exec(line);
    if (heading) section = heading[1]!;
    if (!['colors', 'spacing', 'rounded'].includes(section)) continue;
    const entry = /^ {2}([\w-]+):\s*'([^']*)'\s*$/.exec(line);
    if (!entry) continue;
    const existingGroup = tokens[section];
    const group: JsonObject = object(existingGroup) ? existingGroup : {};
    const type = section === 'colors' ? 'color' : 'dimension';
    group[entry[1]!] = { $type: type, $value: legacyValue(type, entry[2]!) };
    tokens[section] = group;
  }
  if (!Object.keys(tokens).length)
    throw new DesignDomainError(
      'UNSUPPORTED_PROFILE',
      'The generated Mosaik file has no recognized foundation values.',
    );
  document.tokenSets[0]!.document = tokens;
  for (const file of files.filter((entry) => /\.md$/i.test(entry.path)))
    document.documents.push({
      id: `document-${document.documents.length + 1}`,
      title: file.path,
      markdown: readText(file.bytes),
    });
  const components = files.find((file) => /(?:^|\/)COMPONENTS\.md$/i.test(file.path));
  if (components && readText(components.bytes).includes('Generated by mosaik-design-md')) {
    let current: DesignDocument['components'][number] | undefined;
    for (const line of readText(components.bytes).split('\n')) {
      const heading = /^### ([a-z][\w-]*)\s*$/.exec(line);
      if (heading) {
        current = { id: heading[1]!, name: heading[1]!, metadata: { cssTokens: {} }, bindings: [] };
        document.components.push(current);
      }
      const row = /^\| `(--[\w-]+)` \| `(.*?)` \| (.*?) \|$/.exec(line);
      if (current && row) {
        (current.metadata['cssTokens'] as JsonObject)[row[1]!] = {
          declared: row[2]!,
          resolved: row[3]!,
        };
        const reference = /^var\(--([\w-]+)\)$/.exec(row[2]!);
        if (reference)
          for (const group of ['colors', 'spacing', 'rounded']) {
            if (object(tokens[group]) && Object.hasOwn(tokens[group], reference[1]!))
              current.bindings.push({ property: row[1]!, tokenPath: `${group}.${reference[1]}` });
          }
      }
    }
  }
  diagnostics.push({
    severity: 'warning',
    code: 'MOSAIC_DOCUMENT_PROFILE',
    message:
      'Imported documented colors, spacing, radii and component metadata only. Typography rules and CSS behavior remain in the preserved Markdown; no code was executed.',
  });
  return parseDesignDocument(document);
}

/** Structured Mosaik theme JSON: known foundation values, with the whole theme preserved. */
export function importMosaikTheme(
  file: IImportFile,
  diagnostics: DesignDiagnostic[],
): DesignDocument {
  const theme = readJson(file);
  if (
    typeof theme['name'] !== 'string' ||
    !object(theme['layout']) ||
    !object(theme['scheme']) ||
    !object(theme['palette'])
  )
    throw new DesignDomainError(
      'UNSUPPORTED_PROFILE',
      'A structured Mosaik theme with name, layout, scheme and palette is required.',
    );
  const document = createEmptyDocument();
  const base: JsonObject = { layout: {} };
  for (const key of ['radius', 'space', 'thickness']) {
    const value = theme['layout'][key];
    if (value !== undefined)
      (base['layout'] as JsonObject)[key] = {
        $type: 'dimension',
        $value: legacyValue('dimension', value),
      };
  }
  if (typeof theme['fontFamily'] === 'string')
    base['font'] = { family: { $type: 'fontFamily', $value: theme['fontFamily'] } };
  document.tokenSets[0]!.document = base;
  const modes: JsonObject = {};
  for (const mode of ['light', 'dark']) {
    if (!object(theme['scheme'][mode]) || !object(theme['palette'][mode]))
      throw new DesignDomainError(
        'UNSUPPORTED_PROFILE',
        'Both Mosaik scheme/palette modes are required.',
      );
    const scheme = Object.fromEntries(
      Object.entries(theme['scheme'][mode]).map(([name, value]) => [
        name,
        { $type: 'color', $value: colorValue(value) },
      ]),
    );
    const palette: JsonObject = {};
    for (const [family, ramp] of Object.entries(theme['palette'][mode])) {
      if (!object(ramp))
        throw new DesignDomainError(
          'UNSUPPORTED_PROFILE',
          'Mosaik palette families must contain color ramps.',
        );
      palette[family] = Object.fromEntries(
        Object.entries(ramp).map(([step, value]) => [
          step,
          { $type: 'color', $value: colorValue(value) },
        ]),
      );
    }
    const path = `tokens/mosaik-${mode}.tokens.json`;
    document.tokenSets.push({ id: mode, name: mode, path, document: { scheme, palette } });
    modes[mode] = [{ $ref: path }];
  }
  document.resolver = {
    version: '2025.10',
    sets: { base: { sources: [{ $ref: document.tokenSets[0]!.path }] } },
    modifiers: { theme: { contexts: modes, default: 'light' } },
    resolutionOrder: [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/theme' }],
  };
  document.extensions['mosaik.theme'] = theme;
  diagnostics.push({
    severity: 'warning',
    code: 'MOSAIC_FOUNDATION_PROFILE',
    message:
      'Imported Mosaik layout, base font, scheme and palette. Typography/elevation/CSS behavior is preserved in the original theme JSON, not reconstructed as executable components.',
  });
  return parseDesignDocument(document);
}
