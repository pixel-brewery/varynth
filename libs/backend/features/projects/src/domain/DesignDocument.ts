import { z } from 'zod';
import { DesignDomainError } from './DesignDomainError.js';

const unsafeKeys = new Set(['__proto__', 'prototype', 'constructor']);
export const JsonValueSchema = z.json();
export type JsonValue = z.infer<typeof JsonValueSchema>;
export type JsonObject = { [key: string]: JsonValue };

/** Reject non-JSON values, cycles, excessive nesting and prototype-changing keys. */
export function assertSafeJson(value: unknown): asserts value is JsonValue {
  let nodes = 0;
  const ancestors = new Set<object>();
  const visit = (entry: unknown, depth: number): void => {
    if (++nodes > 250_000 || depth > 80) {
      throw new DesignDomainError('DOCUMENT_LIMIT', 'The document exceeds its structural limits.');
    }
    if (entry === null || typeof entry === 'string' || typeof entry === 'boolean') return;
    if (typeof entry === 'number' && Number.isFinite(entry)) return;
    if (typeof entry !== 'object' || entry === null) {
      throw new DesignDomainError('INVALID_JSON', 'Only finite JSON data is accepted.');
    }
    if (ancestors.has(entry))
      throw new DesignDomainError('INVALID_JSON', 'JSON data cannot contain cycles.');
    if (
      !Array.isArray(entry) &&
      Object.getPrototypeOf(entry) !== Object.prototype &&
      Object.getPrototypeOf(entry) !== null
    ) {
      throw new DesignDomainError('INVALID_JSON', 'Only plain JSON objects are accepted.');
    }
    ancestors.add(entry);
    for (const key of Object.keys(entry)) {
      if (unsafeKeys.has(key))
        throw new DesignDomainError('UNSAFE_KEY', `The key ${key} is not permitted.`);
      const descriptor = Object.getOwnPropertyDescriptor(entry, key);
      if (descriptor?.get || descriptor?.set)
        throw new DesignDomainError('INVALID_JSON', 'JSON data cannot contain accessors.');
      visit(descriptor?.value, depth + 1);
    }
    ancestors.delete(entry);
  };
  visit(value, 0);
}

export const JsonObjectSchema = z
  .record(z.string(), JsonValueSchema)
  .superRefine((value, context) => {
    try {
      assertSafeJson(value);
    } catch (error) {
      context.addIssue({
        code: 'custom',
        message: error instanceof Error ? error.message : 'Invalid JSON.',
      });
    }
  });

/** Project-relative paths are data; they never grant filesystem access. */
export function assertSafePath(path: string): void {
  if (
    !path ||
    path.length > 512 ||
    // eslint-disable-next-line no-control-regex -- Control bytes are rejected from external input.
    /[\\\u0000-\u001f?#]/.test(path) ||
    /%(?:2f|5c|00)/i.test(path) ||
    path.startsWith('/') ||
    /^[a-z][a-z\d+.-]*:/i.test(path)
  ) {
    throw new DesignDomainError('UNSAFE_PATH', 'A safe project-relative path is required.');
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    throw new DesignDomainError('UNSAFE_PATH', 'The path has invalid encoding.');
  }
  // eslint-disable-next-line no-control-regex -- Control bytes are rejected from external input.
  if (decoded !== path && /[\\/\u0000-\u001f?#]/.test(decoded.replaceAll('/', ''))) {
    throw new DesignDomainError('UNSAFE_PATH', 'Encoded path separators are not permitted.');
  }
  for (const segment of decoded.split('/')) {
    if (!segment || segment === '.' || segment === '..' || unsafeKeys.has(segment)) {
      throw new DesignDomainError(
        'UNSAFE_PATH',
        'Relative traversal and reserved path segments are not permitted.',
      );
    }
  }
}

const IdentifierSchema = z
  .string()
  .min(1)
  .max(160)
  .refine((value) => !unsafeKeys.has(value), 'Reserved identifier.');
const PathSchema = z
  .string()
  .min(1)
  .max(512)
  .superRefine((value, context) => {
    try {
      assertSafePath(value);
    } catch {
      context.addIssue({ code: 'custom', message: 'Unsafe project-relative path.' });
    }
  });
export const DocumentContextSchema = z.strictObject({
  id: IdentifierSchema,
  label: z.string().min(1).max(160),
  inputs: z.record(z.string(), z.string()).superRefine((value, context) => {
    if (Object.keys(value).some((key) => unsafeKeys.has(key)))
      context.addIssue({ code: 'custom', message: 'Reserved context input.' });
  }),
});
export type DocumentContext = z.infer<typeof DocumentContextSchema>;

const FileReferenceSchema = z.strictObject({
  id: z.uuid(),
  path: PathSchema,
  sha256: z.string().regex(/^[a-f\d]{64}$/),
  mediaType: z.string().min(1).max(160),
});
const TokenBindingSchema = z.strictObject({
  property: z.string().min(1).max(160),
  tokenPath: z.string().min(1).max(512),
  contextId: IdentifierSchema.optional(),
});

/** Canonical persisted package. DTCG documents and extensions remain JSON data. */
export const SnapshotSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    tokenSets: z
      .array(
        z.strictObject({
          id: IdentifierSchema,
          name: z.string().min(1).max(160),
          path: PathSchema,
          document: JsonObjectSchema,
        }),
      )
      .max(256),
    resolver: JsonObjectSchema,
    contexts: z.array(DocumentContextSchema).min(1).max(128),
    components: z
      .array(
        z.strictObject({
          id: IdentifierSchema,
          name: z.string().min(1).max(160),
          description: z.string().max(50_000).optional(),
          metadata: JsonObjectSchema,
          bindings: z.array(TokenBindingSchema).max(256),
        }),
      )
      .max(5_000),
    documents: z
      .array(
        z.strictObject({
          id: IdentifierSchema,
          title: z.string().min(1).max(300),
          markdown: z.string().max(2_000_000),
        }),
      )
      .max(2_000),
    assetRefs: z.array(FileReferenceSchema).max(512),
    sourceRefs: z.array(FileReferenceSchema).max(4_096),
    extensions: JsonObjectSchema,
  })
  .superRefine((document, context) => {
    const unique = (values: string[], label: string): void => {
      if (new Set(values).size !== values.length)
        context.addIssue({ code: 'custom', message: `Duplicate ${label}.` });
    };
    unique(
      document.tokenSets.map((set) => set.id),
      'token-set ID',
    );
    unique(
      document.tokenSets.map((set) => set.path),
      'token-set path',
    );
    unique(
      document.contexts.map((entry) => entry.id),
      'context ID',
    );
    unique(
      document.components.map((entry) => entry.id),
      'component ID',
    );
    unique(
      document.documents.map((entry) => entry.id),
      'document ID',
    );
    unique(
      document.assetRefs.map((entry) => entry.path),
      'asset path',
    );
    unique(
      document.sourceRefs.map((entry) => entry.path),
      'source path',
    );
    unique(
      document.assetRefs.map((entry) => entry.id),
      'asset ID',
    );
    unique(
      document.sourceRefs.map((entry) => entry.id),
      'source ID',
    );
    if (
      document.resolver['version'] !== '2025.10' ||
      !Array.isArray(document.resolver['resolutionOrder'])
    ) {
      context.addIssue({
        code: 'custom',
        path: ['resolver'],
        message: 'A DTCG 2025.10 resolver is required.',
      });
    }
  })
  .meta({ id: 'DesignDocument' });

export type DesignDocument = z.infer<typeof SnapshotSchema>;

/** Parse the persistence boundary without accepting JavaScript objects or code. */
export function parseDesignDocument(input: unknown): DesignDocument {
  assertSafeJson(input);
  const result = SnapshotSchema.safeParse(input);
  if (!result.success) {
    throw new DesignDomainError(
      'INVALID_DOCUMENT',
      'The design document is invalid.',
      result.error.issues.map((issue) => ({
        severity: 'error',
        code: 'SCHEMA_VALIDATION',
        message: issue.message,
        path: issue.path.map(String).join('/'),
      })),
    );
  }
  return result.data;
}

/** Create an actual empty package, independently owned by one project. */
export function createEmptyDocument(
  contexts: DocumentContext[] = [
    { id: 'light', label: 'Light', inputs: { theme: 'light' } },
    { id: 'dark', label: 'Dark', inputs: { theme: 'dark' } },
  ],
): DesignDocument {
  assertSafeJson(contexts);
  contexts = z.array(DocumentContextSchema).min(1).max(128).parse(contexts);
  const modifiers: JsonObject = {};
  for (const context of contexts) {
    for (const [name, value] of Object.entries(context.inputs)) {
      if (!modifiers[name]) modifiers[name] = { contexts: {}, default: value };
      const modifier = modifiers[name] as JsonObject;
      (modifier['contexts'] as JsonObject)[value] = [];
    }
  }
  return parseDesignDocument({
    schemaVersion: 1,
    tokenSets: [{ id: 'base', name: 'Base', path: 'tokens/base.tokens.json', document: {} }],
    resolver: {
      version: '2025.10',
      sets: { base: { sources: [{ $ref: 'tokens/base.tokens.json' }] } },
      modifiers,
      resolutionOrder: [
        { $ref: '#/sets/base' },
        ...Object.keys(modifiers).map((name) => ({ $ref: `#/modifiers/${name}` })),
      ],
    },
    contexts,
    components: [],
    documents: [],
    assetRefs: [],
    sourceRefs: [],
    extensions: {},
  });
}

/** Remap stored file identities when a project or native package is copied. */
export function remapBlobReferences(
  document: DesignDocument,
  mappings: { assets: Record<string, string>; sources: Record<string, string> },
): DesignDocument {
  const next = parseDesignDocument(structuredClone(document));
  for (const [refs, mapping] of [
    [next.assetRefs, mappings.assets],
    [next.sourceRefs, mappings.sources],
  ] as const) {
    for (const reference of refs) {
      if (!Object.hasOwn(mapping, reference.id))
        throw new DesignDomainError(
          'BLOB_MAPPING_MISSING',
          'A copied file reference has no replacement identity.',
        );
      reference.id = mapping[reference.id]!;
    }
  }
  return parseDesignDocument(next);
}

export { DesignDomainError } from './DesignDomainError.js';
export type { DesignDiagnostic } from './DesignDomainError.js';
