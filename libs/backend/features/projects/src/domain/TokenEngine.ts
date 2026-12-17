import { defineConfig, lintRunner, Logger, parse } from '@terrazzo/parser';
import type { LogEntry } from '@terrazzo/parser';
import { assertSafeJson, assertSafePath, parseDesignDocument } from './DesignDocument.js';
import type { DesignDocument, JsonObject, JsonValue } from './DesignDocument.js';
import { DesignDomainError } from './DesignDomainError.js';
import type { DesignDiagnostic } from './DesignDomainError.js';

const packageRoot = new URL('https://varynth.invalid/project/');

export type ResolvedToken = {
  id: string;
  path: string;
  setId: string;
  type: string;
  value: JsonValue;
  rawValue: JsonValue;
  description: string;
  references: string[];
  sourcePath: string;
};
export type ResolvedContext = {
  contextId: string;
  tokens: ResolvedToken[];
  diagnostics: DesignDiagnostic[];
};
export interface ITokenUpdate {
  setId: string;
  path: string;
  value: JsonValue;
}

interface ITokenOrigin {
  setId: string;
  path: string;
  sourcePath: string;
}

class DiagnosticLogger extends Logger {
  public constructor(
    private readonly _diagnostics: DesignDiagnostic[],
    private readonly _contextId: string,
  ) {
    super({ level: 'silent' });
  }
  public override error(...entries: LogEntry[]): void {
    for (const entry of entries) {
      this.errorCount++;
      this._diagnostics.push({
        severity: 'error',
        code: `DTCG_${entry.group.toUpperCase()}`,
        message: entry.message,
        contextId: this._contextId,
      });
    }
    if (entries.some((entry) => !entry.continueOnError)) {
      throw new DesignDomainError('INVALID_TOKENS', 'The token document could not be resolved.');
    }
  }
  public override warn(...entries: LogEntry[]): void {
    for (const entry of entries) {
      this.warnCount++;
      this._diagnostics.push({
        severity: 'warning',
        code: `DTCG_${entry.group.toUpperCase()}`,
        message: entry.message,
        contextId: this._contextId,
      });
    }
  }
}

function object(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function tokenAt(document: JsonObject, path: string): JsonObject | undefined {
  let current: JsonValue = document;
  for (const segment of path.split('.')) {
    if (
      !segment ||
      ['__proto__', 'prototype', 'constructor'].includes(segment) ||
      !object(current) ||
      !Object.hasOwn(current, segment)
    )
      return undefined;
    current = current[segment]!;
  }
  return object(current) && Object.hasOwn(current, '$value') ? current : undefined;
}

/** Mark cloned definitions before resolver merging, which otherwise loses source identity. */
function markTokenOrigins(
  value: JsonValue,
  key: string,
  origins: Map<string, ITokenOrigin>,
  source: Omit<ITokenOrigin, 'path'>,
  path: string[] = [],
): void {
  if (Array.isArray(value)) {
    value.forEach((child, index) =>
      markTokenOrigins(child, key, origins, source, [...path, String(index)]),
    );
    return;
  }
  if (!object(value)) return;
  if (Object.hasOwn(value, '$value')) {
    const extensions = value['$extensions'];
    // Leave invalid extensions untouched so the canonical parser can reject them.
    if (extensions !== undefined && !object(extensions)) return;
    const id = String(origins.size);
    origins.set(id, { ...source, path: path.join('.') });
    value['$extensions'] = { ...extensions, [key]: id };
    return;
  }
  for (const [name, child] of Object.entries(value)) {
    if (name !== '$extensions' && name !== '$value')
      markTokenOrigins(child, key, origins, source, [...path, name]);
  }
}

function inspectReferences(value: JsonValue, sourceUrl: URL): void {
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    if ((key === '$ref' || key === '$extends') && typeof child === 'string') {
      if (child.startsWith('{') && child.endsWith('}')) continue;
      if (/^[a-z][a-z\d+.-]*:/i.test(child) || child.startsWith('//') || child.includes('\\')) {
        throw new DesignDomainError(
          'EXTERNAL_REFERENCE',
          'Token references must stay inside the imported package.',
        );
      }
      let target: URL;
      try {
        target = new URL(child, sourceUrl);
      } catch {
        throw new DesignDomainError(
          'INVALID_REFERENCE',
          'A token reference is not a valid package reference.',
        );
      }
      if (
        target.origin !== packageRoot.origin ||
        !target.pathname.startsWith(packageRoot.pathname) ||
        target.search
      ) {
        throw new DesignDomainError(
          'EXTERNAL_REFERENCE',
          'Token references cannot escape the imported package.',
        );
      }
      let decoded: string;
      try {
        decoded = decodeURIComponent(target.hash);
      } catch {
        throw new DesignDomainError('INVALID_REFERENCE', 'A token reference has invalid encoding.');
      }
      if (
        decoded
          .split('/')
          .some((segment) => ['__proto__', 'prototype', 'constructor'].includes(segment))
      ) {
        throw new DesignDomainError('UNSAFE_KEY', 'Reserved reference segments are not permitted.');
      }
    }
    inspectReferences(child, sourceUrl);
  }
}

function uniqueDiagnostics(diagnostics: DesignDiagnostic[]): DesignDiagnostic[] {
  const seen = new Set<string>();
  return diagnostics.filter((diagnostic) => {
    const key = JSON.stringify(diagnostic);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Guard primitive DTCG shapes before normalization can accept legacy expressions. */
function primitiveDiagnostics(document: DesignDocument, contextId: string): DesignDiagnostic[] {
  const diagnostics: DesignDiagnostic[] = [];
  const visit = (
    node: JsonObject,
    inheritedType: string | undefined,
    source: string,
    path: string[],
  ): void => {
    const type = typeof node['$type'] === 'string' ? node['$type'] : inheritedType;
    if (Object.hasOwn(node, '$value')) {
      const value = node['$value'];
      if (typeof value === 'string' && /^\{[^{}]+\}$/.test(value)) return;
      if (object(value) && typeof value['$ref'] === 'string') return;
      let valid = true;
      if (type === 'number') valid = typeof value === 'number' && Number.isFinite(value);
      if (type === 'dimension')
        valid =
          object(value) &&
          typeof value['value'] === 'number' &&
          Number.isFinite(value['value']) &&
          ['px', 'rem'].includes(String(value['unit']));
      if (type === 'duration')
        valid =
          object(value) &&
          typeof value['value'] === 'number' &&
          Number.isFinite(value['value']) &&
          ['ms', 's'].includes(String(value['unit']));
      if (type === 'color')
        valid =
          object(value) &&
          typeof value['colorSpace'] === 'string' &&
          Array.isArray(value['components']);
      if (type === 'fontFamily')
        valid =
          typeof value === 'string' ||
          (Array.isArray(value) &&
            value.length > 0 &&
            value.every((family) => typeof family === 'string'));
      if (type === 'boolean') valid = typeof value === 'boolean';
      if (type === 'string') valid = typeof value === 'string';
      if (!valid)
        diagnostics.push({
          severity: 'error',
          code: 'INVALID_TOKEN_VALUE',
          message: `Token ${path.join('.')} does not contain a DTCG ${type} literal or a complete alias.`,
          path: `${source}#/${path.join('/')}/$value`,
          contextId,
        });
      return;
    }
    for (const [name, child] of Object.entries(node))
      if (!name.startsWith('$') && object(child)) visit(child, type, source, [...path, name]);
  };
  for (const set of document.tokenSets) visit(set.document, undefined, set.path, []);
  return diagnostics;
}

/** Resolve with Terrazzo using an explicit in-memory source loader, never its I/O fallback. */
export async function resolveContext(
  input: DesignDocument,
  contextId: string,
): Promise<ResolvedContext> {
  const diagnostics: DesignDiagnostic[] = [];
  const output: ResolvedContext = { contextId, tokens: [], diagnostics };
  try {
    const document = parseDesignDocument(input);
    const importerMetadata = document.extensions['dev.varynth'];
    const resolverPath =
      object(importerMetadata) && typeof importerMetadata['resolverPath'] === 'string'
        ? importerMetadata['resolverPath']
        : 'varynth.resolver.json';
    assertSafePath(resolverPath);
    const resolverUrl = new URL(resolverPath, packageRoot);
    const context = document.contexts.find((entry) => entry.id === contextId);
    if (!context)
      throw new DesignDomainError('CONTEXT_NOT_FOUND', 'The selected context does not exist.');
    diagnostics.push(...primitiveDiagnostics(document, contextId));
    if (diagnostics.some((diagnostic) => diagnostic.severity === 'error')) return output;
    const files = new Map<string, string>();
    // This opaque extension exists only in parser input clones, never persisted or returned.
    // Each literal definition (including inline resolver definitions) gets its own marker,
    // so the resolver's actual merge order determines the winning authoring source.
    const originKey = `dev.varynth.runtime-origin.${crypto.randomUUID()}`;
    const origins = new Map<string, ITokenOrigin>();
    for (const set of document.tokenSets) {
      assertSafePath(set.path);
      const url = new URL(set.path, packageRoot);
      inspectReferences(set.document, url);
      const tokens = structuredClone(set.document);
      markTokenOrigins(tokens, originKey, origins, { setId: set.id, sourcePath: set.path });
      files.set(url.href, JSON.stringify(tokens));
    }
    inspectReferences(document.resolver, resolverUrl);
    const resolver = structuredClone(document.resolver);
    markTokenOrigins(resolver, originKey, origins, { setId: '', sourcePath: resolverPath });
    files.set(resolverUrl.href, JSON.stringify(resolver));
    const logger = new DiagnosticLogger(diagnostics, contextId);
    const config = defineConfig({ permutationLimit: 128 }, { cwd: packageRoot, logger });
    const parsed = await parse(
      { filename: resolverUrl, src: resolver },
      {
        config,
        logger,
        skipLint: true,
        req: async (url) => {
          const target = new URL(url);
          target.hash = '';
          const contents = files.get(target.href);
          if (contents === undefined)
            throw new DesignDomainError(
              'SOURCE_NOT_FOUND',
              'A referenced token source is not present in the package.',
            );
          return contents;
        },
      },
    );
    if (!parsed.resolver.isValidInput(context.inputs))
      throw new DesignDomainError(
        'INVALID_CONTEXT',
        'The context inputs are not accepted by this resolver.',
      );
    const resolved = parsed.resolver.apply(context.inputs);
    await lintRunner({ tokens: resolved, sources: parsed.sources, config, logger });
    if (diagnostics.some((diagnostic) => diagnostic.severity === 'error')) return output;
    const referencePaths = new Map<string, string>();
    for (const token of Object.values(resolved)) {
      referencePaths.set(token.id, token.id);
      referencePaths.set(token.jsonID, token.id);
    }
    output.tokens = Object.values(resolved).map((token) => {
      const original = object(token.originalValue) ? token.originalValue : undefined;
      const extensions = original?.['$extensions'];
      const marker = object(extensions) ? extensions[originKey] : undefined;
      const origin = typeof marker === 'string' ? origins.get(marker) : undefined;
      const source = document.tokenSets.find((set) => set.id === origin?.setId);
      const authoringToken =
        source && origin?.path === token.id ? tokenAt(source.document, token.id) : undefined;
      // Reparented references and inline definitions have no direct editable source path.
      const setId = authoringToken ? source!.id : '';
      const rawValue = authoringToken
        ? authoringToken['$value']!
        : (original?.['$value'] ?? token.$value);
      assertSafeJson(token.$value);
      assertSafeJson(rawValue);
      return {
        id: token.id,
        path: token.id,
        setId,
        type: token.$type,
        value: structuredClone(token.$value),
        rawValue: structuredClone(rawValue),
        description: token.$description ?? '',
        references: [
          ...new Set(
            [...(token.aliasChain ?? []), ...(token.dependencies ?? [])]
              .map(
                (reference) =>
                  referencePaths.get(reference) ??
                  referencePaths.get(reference.replace(/\/\$(?:value|extensions)(?:\/.*)?$/, '')),
              )
              .filter((path): path is string => !!path && path !== token.id),
          ),
        ],
        sourcePath: origin?.sourcePath ?? resolverPath,
      };
    });
    for (const component of document.components) {
      for (const binding of component.bindings) {
        if (
          (!binding.contextId || binding.contextId === contextId) &&
          !output.tokens.some((token) => token.path === binding.tokenPath)
        ) {
          diagnostics.push({
            severity: 'error',
            code: 'BINDING_NOT_FOUND',
            message: `Component ${component.name} references missing token ${binding.tokenPath}.`,
            contextId,
          });
        }
      }
    }
  } catch (error) {
    if (!diagnostics.some((diagnostic) => diagnostic.severity === 'error')) {
      diagnostics.push({
        severity: 'error',
        code: error instanceof DesignDomainError ? error.code : 'TOKEN_RESOLUTION_FAILED',
        message:
          error instanceof Error ? error.message : 'The token document could not be resolved.',
        contextId,
      });
    }
    output.tokens = [];
  }
  output.diagnostics = uniqueDiagnostics(diagnostics);
  return output;
}

/** Validate every declared UI context rather than only the resolver's default. */
export async function validateDesignDocument(
  document: DesignDocument,
): Promise<DesignDiagnostic[]> {
  const parsed = parseDesignDocument(document);
  const diagnostics: DesignDiagnostic[] = [];
  for (const context of parsed.contexts)
    diagnostics.push(...(await resolveContext(parsed, context.id)).diagnostics);
  return uniqueDiagnostics(diagnostics);
}

/** Update one declared source value. Revision checks and persistence belong to the application. */
export async function applyTokenUpdate(
  document: DesignDocument,
  update: ITokenUpdate,
): Promise<DesignDocument> {
  assertSafeJson(update.value);
  const next = parseDesignDocument(structuredClone(document));
  const set = next.tokenSets.find((entry) => entry.id === update.setId);
  const token = set && tokenAt(set.document, update.path);
  if (!token)
    throw new DesignDomainError('TOKEN_NOT_FOUND', 'The editable token definition was not found.');
  token['$value'] = structuredClone(update.value);
  const diagnostics = await validateDesignDocument(next);
  if (diagnostics.some((entry) => entry.severity === 'error'))
    throw new DesignDomainError(
      'INVALID_TOKEN_UPDATE',
      'The token update is invalid.',
      diagnostics,
    );
  return next;
}
