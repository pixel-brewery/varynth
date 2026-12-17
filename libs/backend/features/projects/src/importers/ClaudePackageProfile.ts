import { createHash } from 'node:crypto';
import { parse as parseCss } from 'postcss';
import type { Declaration, Document } from 'postcss';
import {
  assertSafePath,
  createEmptyDocument,
  DesignDomainError,
  parseDesignDocument,
} from '../domain/index.js';
import type { DesignDiagnostic, DesignDocument, JsonObject, JsonValue } from '../domain/index.js';
import { readJson, readText } from './ImportFiles.js';
import type { IImportFile } from './ImportTypes.js';
import { colorValue } from './TokenProfiles.js';

interface ICssToken {
  name: string;
  value: string;
  sourcePath: string;
  scope: string;
  kind?: string;
  important?: boolean;
}

interface IPackage {
  prefix: string;
  files: Map<string, IImportFile>;
  manifest?: JsonObject;
  sync?: JsonObject;
}

const metadataKey = 'dev.varynth.claudePackage';
const tokenMetadataKey = 'dev.varynth.claudeCss';
const maximumRecords = 20_000;
const maximumComponents = 5_000;
const maximumSources = 256;
const maximumValueLength = 64 * 1024;
const numericLiteral = '-?(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
const dimensionLiteral = new RegExp(`^(${numericLiteral})(px|rem)$`);
const durationLiteral = new RegExp(`^(${numericLiteral})(ms|s)$`);
const numberLiteral = new RegExp(`^${numericLiteral}$`);
const channelLiteral = '(?:\\d+(?:\\.\\d+)?|\\.\\d+)';
const rgbLiteral = new RegExp(
  `^(?:rgb\\(\\s*${channelLiteral}\\s*,\\s*${channelLiteral}\\s*,\\s*${channelLiteral}\\s*\\)|rgba\\(\\s*${channelLiteral}\\s*,\\s*${channelLiteral}\\s*,\\s*${channelLiteral}\\s*,\\s*${channelLiteral}\\s*\\))$`,
);

const object = (value: JsonValue | undefined): value is JsonObject =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const hash = (value: string): string => createHash('sha256').update(value).digest('hex');
const fail = (message: string): never => {
  throw new DesignDomainError('INVALID_CLAUDE_PACKAGE', message);
};

function records(
  value: JsonValue | undefined,
  field: string,
  maximum = maximumComponents,
): JsonObject[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > maximum || !value.every(object))
    return fail(`The Claude ${field} records are invalid or exceed their limit.`);
  return value;
}

function sourcePath(bundle: IPackage, path: JsonValue | undefined): string {
  if (typeof path !== 'string')
    return fail('A Claude source reference must be a package-relative path.');
  assertSafePath(path);
  const full = `${bundle.prefix}${path}`;
  assertSafePath(full);
  if (!bundle.files.has(full))
    return fail('A declared Claude source file is missing from the selected package.');
  return full;
}

function optionalJson(bundle: IPackage, name: string): JsonObject | undefined {
  const file = bundle.files.get(`${bundle.prefix}${name}`);
  return file ? readJson(file) : undefined;
}

function identifyPackage(files: readonly IImportFile[]): IPackage | undefined {
  const markers = files.filter((file) => /(?:^|\/)_ds_(?:manifest|sync)\.json$/i.test(file.path));
  if (!markers.length) return undefined;
  const prefixes = new Set(
    markers.map((file) => file.path.slice(0, file.path.lastIndexOf('/') + 1)),
  );
  if (prefixes.size !== 1) return fail('Choose one Claude design-system package at a time.');
  const map = new Map<string, IImportFile>();
  for (const file of files) {
    assertSafePath(file.path);
    if (map.has(file.path)) return fail('The Claude package contains duplicate source paths.');
    map.set(file.path, file);
  }
  const prefix = [...prefixes][0]!;
  const bundle: IPackage = { prefix, files: map };
  const manifest = markers.find((file) => /_ds_manifest\.json$/i.test(file.path));
  const sync = markers.find((file) => /_ds_sync\.json$/i.test(file.path));
  if (manifest) {
    bundle.manifest = readJson(manifest);
    if (!['tokens', 'components', 'cards'].some((key) => Array.isArray(bundle.manifest?.[key]))) {
      return fail('The Claude manifest has no recognized token, component or card inventory.');
    }
  }
  if (sync) {
    bundle.sync = readJson(sync);
    if (bundle.sync['shape'] !== 'package')
      return fail('The Claude sync marker does not describe a package export.');
  }
  if (!bundle.manifest) {
    const readme = files.some(
      (file) => file.path.toLowerCase() === `${prefix}readme.md`.toLowerCase(),
    );
    const hashes = bundle.sync?.['sourceHashes'];
    if (!readme || !object(hashes) || !Object.keys(hashes).length)
      return fail('A Claude sync package requires a README and a source inventory.');
    for (const [path, digest] of Object.entries(hashes)) {
      sourcePath(bundle, path);
      if (typeof digest !== 'string' || !/^[a-f\d]{8,64}$/i.test(digest))
        return fail('The Claude source inventory is invalid.');
    }
  }
  return bundle;
}

function manifestTokens(bundle: IPackage): ICssToken[] {
  return records(bundle.manifest?.['tokens'], 'token', maximumRecords).map((entry) => {
    if (
      typeof entry['name'] !== 'string' ||
      !entry['name'].startsWith('--') ||
      entry['name'].length > 512 ||
      typeof entry['value'] !== 'string' ||
      entry['value'].length > maximumValueLength
    ) {
      return fail('A Claude token requires a bounded CSS property name and literal source value.');
    }
    if (
      entry['scope'] !== undefined &&
      (typeof entry['scope'] !== 'string' || entry['scope'].length > 4096)
    )
      return fail('A Claude token scope is invalid.');
    if (entry['kind'] !== undefined && typeof entry['kind'] !== 'string')
      return fail('A Claude token kind is invalid.');
    return {
      name: entry['name'],
      value: entry['value'],
      sourcePath: sourcePath(bundle, entry['definedIn']),
      scope: typeof entry['scope'] === 'string' && entry['scope'] ? entry['scope'] : ':root',
      ...(typeof entry['kind'] === 'string' ? { kind: entry['kind'] } : {}),
    };
  });
}

function declarationScope(declaration: Declaration): string {
  const scope: string[] = [];
  for (
    let parent: Declaration['parent'] | Document = declaration.parent;
    parent;
    parent = parent.parent
  ) {
    if (parent.type === 'rule') scope.unshift(parent.selector);
    else if (parent.type === 'atrule')
      scope.unshift(`@${parent.name}${parent.params ? ` ${parent.params}` : ''}`);
  }
  return scope.join(' | ') || ':root';
}

/** Parse CSS as syntax only: no plugins, imports, browser styles or external resources. */
function cssTokens(bundle: IPackage): ICssToken[] {
  const cssFiles = [...bundle.files.values()].filter(
    (file) => file.path.startsWith(bundle.prefix) && /\.css$/i.test(file.path),
  );
  if (cssFiles.length > maximumSources)
    return fail('The Claude package contains too many CSS sources.');
  const tokens: ICssToken[] = [];
  for (const file of cssFiles) {
    let root;
    try {
      root = parseCss(readText(file.bytes), { from: undefined, map: false });
    } catch {
      return fail('A Claude CSS source could not be parsed as data.');
    }
    root.walkDecls((declaration) => {
      if (!declaration.prop.startsWith('--')) return;
      const value = declaration.raws.value?.raw ?? declaration.value;
      const scope = declarationScope(declaration);
      if (
        tokens.length >= maximumRecords ||
        value.length > maximumValueLength ||
        declaration.prop.length > 512 ||
        scope.length > 4096
      )
        return fail('The Claude CSS inventory exceeds its structural limits.');
      tokens.push({
        name: declaration.prop,
        value,
        sourcePath: file.path,
        scope,
        ...(declaration.important ? { important: true } : {}),
      });
    });
  }
  return tokens;
}

function literalToken(token: ICssToken): JsonObject {
  const value = token.value.trim();
  const metadata: JsonObject = {
    name: token.name,
    rawValue: token.value,
    sourcePath: token.sourcePath,
    scope: token.scope,
  };
  if (token.kind !== undefined) metadata['declaredKind'] = token.kind;
  if (token.important !== undefined) metadata['important'] = token.important;
  const base: JsonObject = {
    $type: 'string',
    $value: token.value,
    $description: `${token.name} — ${token.scope} — ${token.sourcePath}`,
    $extensions: { [tokenMetadataKey]: metadata },
  };
  if (/^#(?:[a-f\d]{3}|[a-f\d]{4}|[a-f\d]{6}|[a-f\d]{8})$/i.test(value) || rgbLiteral.test(value)) {
    const color = colorValue(value);
    if (
      object(color) &&
      Array.isArray(color['components']) &&
      color['components'].every((part) => typeof part === 'number' && part >= 0 && part <= 1) &&
      (color['alpha'] === undefined ||
        (typeof color['alpha'] === 'number' && color['alpha'] >= 0 && color['alpha'] <= 1))
    ) {
      return { ...base, $type: 'color', $value: color };
    }
  }
  const dimension = dimensionLiteral.exec(value);
  if (dimension && Number.isFinite(Number(dimension[1])))
    return {
      ...base,
      $type: 'dimension',
      $value: { value: Number(dimension[1]), unit: dimension[2]! },
    };
  const duration = durationLiteral.exec(value);
  if (duration && Number.isFinite(Number(duration[1])) && Number(duration[1]) >= 0)
    return {
      ...base,
      $type: 'duration',
      $value: { value: Number(duration[1]), unit: duration[2]! },
    };
  if (numberLiteral.test(value) && Number.isFinite(Number(value)))
    return { ...base, $type: 'number', $value: Number(value) };
  return base;
}

function tokenKey(name: string): string {
  if (/^--[a-z\d_-]+$/i.test(name) && name.length <= 200) return name;
  return `css-${name.replace(/[^a-z\d_-]/gi, '-').slice(0, 120)}-${hash(name).slice(0, 16)}`;
}

function addTokens(document: DesignDocument, tokens: ICssToken[]): number {
  const sources = new Map<string, DesignDocument['tokenSets'][number]>();
  let rawCount = 0;
  for (const token of tokens) {
    let set = sources.get(token.sourcePath);
    const sourceKey = `source-${hash(token.sourcePath)}`;
    if (!set) {
      if (sources.size >= maximumSources)
        return fail('The Claude package contains too many token source files.');
      set = {
        id: sourceKey,
        name:
          token.sourcePath.length <= 160
            ? token.sourcePath
            : `${token.sourcePath.slice(0, 140)}…${hash(token.sourcePath).slice(0, 16)}`,
        path: `tokens/claude-${hash(token.sourcePath)}.tokens.json`,
        document: { [sourceKey]: {} },
      };
      sources.set(token.sourcePath, set);
    }
    const source = set.document[sourceKey];
    if (!object(source)) return fail('The Claude token source is inconsistent.');
    const scopeKey = token.scope === ':root' ? 'root' : `scope-${hash(token.scope)}`;
    if (!object(source[scopeKey])) source[scopeKey] = {};
    const group = source[scopeKey];
    if (!object(group)) return fail('The Claude token scope is inconsistent.');
    const name = tokenKey(token.name);
    let key = name;
    let ordinal = 1;
    while (Object.hasOwn(group, key)) key = `${name}--declaration-${++ordinal}`;
    const value = literalToken(token);
    const extensions = value['$extensions'];
    if (object(extensions) && object(extensions[tokenMetadataKey]))
      extensions[tokenMetadataKey]['declarationOrdinal'] = ordinal;
    if (value['$type'] === 'string') rawCount++;
    group[key] = value;
  }
  document.tokenSets = [...sources.values()];
  // Match the canonical DTCG importer: referenced sets are normalized into
  // resolver set entries. Anonymous inline sources are not applied by Terrazzo.
  document.resolver = {
    version: '2025.10',
    sets: Object.fromEntries(
      document.tokenSets.map((set) => [set.id, { sources: [{ $ref: set.path }] }]),
    ),
    resolutionOrder: document.tokenSets.map((set) => ({ $ref: `#/sets/${set.id}` })),
  };
  return rawCount;
}

function componentName(value: JsonValue | undefined): string {
  if (typeof value !== 'string' || !value.trim() || value.length > 160)
    return fail('A Claude component or card name is invalid.');
  return value;
}

function addComponents(document: DesignDocument, bundle: IPackage): void {
  const existingCards = new Map<string, DesignDocument['components'][number]>();
  const entries = records(bundle.manifest?.['components'], 'component');
  if (!bundle.manifest) {
    for (const file of bundle.files.values()) {
      if (
        !file.path.startsWith(`${bundle.prefix}components/`) ||
        !/\.(?:jsx|tsx)$/i.test(file.path)
      )
        continue;
      const relative = file.path.slice(bundle.prefix.length);
      const base = relative.replace(/\.(?:jsx|tsx)$/i, '');
      if (
        !bundle.files.has(`${bundle.prefix}${base}.prompt.md`) ||
        !bundle.files.has(`${bundle.prefix}${base}.d.ts`)
      )
        return fail('A Claude package component is missing its documentation or type source.');
      entries.push({ name: base.split('/').at(-1)!, sourcePath: relative });
    }
    if (!entries.length || entries.length > maximumComponents)
      return fail('The Claude sync package has no bounded component inventory.');
  }
  for (const entry of entries) {
    const path = sourcePath(bundle, entry['sourcePath']);
    const base = path.replace(/\.[^/.]+$/, '');
    const metadata: JsonObject = {
      sourcePath: path,
      recordKind: 'component-source',
      manifest: entry,
    };
    const description = bundle.files.get(`${base}.prompt.md`);
    if (description) {
      metadata['descriptionPath'] = description.path;
      metadata['descriptionMarkdown'] = readText(description.bytes);
    }
    if (bundle.files.has(`${base}.d.ts`)) metadata['typeDeclarationPath'] = `${base}.d.ts`;
    if (bundle.files.has(`${base}.html`)) metadata['cardPath'] = `${base}.html`;
    const component = {
      id: `claude-component-${document.components.length + 1}`,
      name: componentName(entry['name']),
      metadata,
      bindings: [],
    };
    document.components.push(component);
    existingCards.set(`${base}.html`, component);
  }
  for (const card of records(bundle.manifest?.['cards'], 'card')) {
    const path = sourcePath(bundle, card['path']);
    const existing = existingCards.get(path);
    if (existing) {
      existing.metadata['card'] = card;
      continue;
    }
    const relative = path.slice(bundle.prefix.length);
    // Foundation/theme/template cards remain structured package metadata, not invented components.
    if (!relative.startsWith('components/')) continue;
    const name =
      card['name'] ??
      relative
        .split('/')
        .at(-1)!
        .replace(/\.html$/i, '');
    document.components.push({
      id: `claude-component-${document.components.length + 1}`,
      name: componentName(name),
      metadata: { sourcePath: path, cardPath: path, recordKind: 'component-card', card },
      bindings: [],
    });
  }
}

/**
 * Project a recognized Claude design-system package into managed data only.
 * Unrecognized legacy packages return undefined for the existing importer;
 * recognized malformed packages fail without executing or fetching their sources.
 */
export function importClaudePackage(
  files: readonly IImportFile[],
  diagnostics: DesignDiagnostic[],
): DesignDocument | undefined {
  const bundle = identifyPackage(files);
  if (!bundle) return undefined;
  const document = createEmptyDocument([
    { id: 'default', label: 'Imported declarations', inputs: {} },
  ]);
  const tokens =
    bundle.manifest?.['tokens'] === undefined ? cssTokens(bundle) : manifestTokens(bundle);
  const rawCount = addTokens(document, tokens);
  for (const file of files.filter(
    (entry) => entry.path.startsWith(bundle.prefix) && /\.md$/i.test(entry.path),
  )) {
    const markdown = readText(file.bytes);
    const title = /^#\s+(.+)$/m.exec(markdown)?.[1] ?? file.path;
    document.documents.push({
      id: `claude-document-${document.documents.length + 1}`,
      title: title.slice(0, 300),
      markdown,
    });
  }
  addComponents(document, bundle);
  const metadata: JsonObject = {
    profileVersion: 1,
    kind: bundle.manifest ? 'manifest' : 'sync-package',
    tokenRecordCount: tokens.length,
    rawStringCount: rawCount,
  };
  if (bundle.manifest) metadata['manifest'] = bundle.manifest;
  if (bundle.sync) metadata['sync'] = bundle.sync;
  const builtIn = optionalJson(bundle, '_builtin.json');
  const theme = optionalJson(bundle, 'theme.json');
  if (builtIn) metadata['builtIn'] = builtIn;
  if (theme) metadata['theme'] = theme;
  document.extensions[metadataKey] = metadata;
  diagnostics.push({
    severity: 'warning',
    code: 'CLAUDE_PACKAGE_PROFILE',
    message:
      'Imported the package inventory, Markdown, component descriptions and literal CSS declarations. Source bundles and HTML cards are preserved data and are never executed. CSS selectors are declaration namespaces, not evaluated theme contexts.',
  });
  if (rawCount)
    diagnostics.push({
      severity: 'warning',
      code: 'CLAUDE_CSS_STRINGS',
      message: `${rawCount} CSS values remain literal strings. CSS variables, cascade, expressions and unrecognized values were not resolved or assigned invented semantic types.`,
    });
  return parseDesignDocument(document);
}
