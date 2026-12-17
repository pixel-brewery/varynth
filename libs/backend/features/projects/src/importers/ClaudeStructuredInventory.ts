import { assertSafePath, DesignDomainError } from '../domain/index.js';
import type { DesignDiagnostic, DesignDocument, JsonObject, JsonValue } from '../domain/index.js';
import { readJson, readText } from './ImportFiles.js';
import type { IImportFile } from './ImportTypes.js';

export const CLAUDE_STRUCTURED_METADATA_KEY = 'dev.varynth.claudeStructured';

const object = (value: JsonValue | undefined): value is JsonObject =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const fail = (message: string): never => {
  throw new DesignDomainError('INVALID_CLAUDE_STRUCTURED', message);
};

interface IComponentSources {
  name: string;
  declaration?: JsonObject;
  readme?: IImportFile;
  api?: IImportFile;
}

function rows(value: JsonValue | undefined, field: string, maximum: number): JsonObject[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > maximum || !value.every(object))
    return fail(`The structured Claude ${field} inventory is invalid or exceeds its limit.`);
  return value;
}

function componentName(value: JsonValue | undefined): string {
  if (
    typeof value !== 'string' ||
    !value ||
    value.length > 160 ||
    // eslint-disable-next-line no-control-regex -- Control bytes are rejected from external input.
    /[/\\\u0000-\u001f]/.test(value)
  )
    return fail('A structured Claude component requires a bounded name.');
  assertSafePath(`components/${value}/README.md`);
  return value;
}

function addComponents(
  document: DesignDocument,
  prefix: string,
  files: Map<string, IImportFile>,
  manifest: JsonObject | undefined,
  manifestPath: string,
): number {
  const components = new Map<string, IComponentSources>();
  for (const declaration of rows(manifest?.['components'], 'component', 5_000)) {
    const name = componentName(declaration['name']);
    if (components.has(name))
      return fail('The structured Claude manifest has duplicate components.');
    components.set(name, { name, declaration });
  }
  for (const file of files.values()) {
    if (!file.path.startsWith(prefix)) continue;
    const relative = file.path.slice(prefix.length);
    const readme = /^components\/([^/]+)\/README\.md$/i.exec(relative);
    const api = /^api\/components\/([^/]+)\.md$/i.exec(relative);
    const match = readme ?? api;
    if (!match) continue;
    const name = componentName(match[1]);
    const entry: IComponentSources = components.get(name) ?? { name };
    if (readme) entry.readme = file;
    else entry.api = file;
    components.set(name, entry);
  }
  if (components.size > 5_000)
    return fail('The structured Claude component inventory exceeds its limit.');
  const sharedBundle = files.get(`${prefix}components/bundle.js`);
  let missingDocumentation = 0;
  for (const entry of components.values()) {
    const content = entry.readme ?? entry.api;
    const preview = files.get(`${prefix}components/${entry.name}/preview.html`);
    const declarationFile = files.get(`${prefix}components/${entry.name}/index.d.ts`);
    const metadata: JsonObject = {
      sourcePath: content?.path ?? manifestPath,
      recordKind: content ? 'component-documentation' : 'declared-component',
      missingDoc: !content,
      missingPreview: !preview,
    };
    if (entry.declaration) metadata[CLAUDE_STRUCTURED_METADATA_KEY] = entry.declaration;
    if (content) {
      metadata['descriptionPath'] = content.path;
      metadata['descriptionMarkdown'] = readText(content.bytes);
    } else missingDocumentation++;
    if (entry.api) metadata['apiPath'] = entry.api.path;
    if (preview) metadata['previewSourcePath'] = preview.path;
    if (declarationFile) metadata['typeDeclarationPath'] = declarationFile.path;
    if (sharedBundle) metadata['sharedBundlePath'] = sharedBundle.path;
    document.components.push({
      id: `claude-component-${document.components.length + 1}`,
      name: entry.name,
      ...(typeof entry.declaration?.['summary'] === 'string'
        ? { description: entry.declaration['summary'] }
        : {}),
      metadata,
      bindings: [],
    });
  }
  return missingDocumentation;
}

/** Project native blob paths to logical inventory names without renaming preserved bytes or refs. */
function assetPath(
  prefix: string,
  logicalPath: string,
  blob: JsonValue | undefined,
  files: Map<string, IImportFile>,
): string | undefined {
  assertSafePath(logicalPath);
  const direct = `${prefix}${logicalPath}`;
  assertSafePath(direct);
  if (files.has(direct)) return direct;
  if (blob === undefined) return undefined;
  if (typeof blob !== 'string' || !/^[a-zA-Z\d_-]{1,160}$/.test(blob))
    return fail('A structured Claude asset has an invalid blob identity.');
  const archivePrefix = prefix.endsWith('project/') ? prefix.slice(0, -'project/'.length) : prefix;
  const start = `${archivePrefix}_assets/${blob}`;
  const matches = [...files.keys()].filter(
    (path) =>
      path === start ||
      (path.startsWith(`${start}.`) && !path.slice(start.length + 1).includes('/')),
  );
  if (matches.length > 1)
    return fail('A structured Claude blob identity has multiple physical files.');
  return matches[0];
}

function addAssets(
  prefix: string,
  files: Map<string, IImportFile>,
  designSystem: JsonObject | undefined,
  manifest: JsonObject | undefined,
  metadata: JsonObject,
): number {
  const available = new Map<string, JsonObject>();
  const missing = new Set<string>();
  const add = (
    logical: string,
    name: string,
    group: JsonValue,
    original: JsonObject,
    blob?: JsonValue,
  ): void => {
    const physical = assetPath(prefix, logical, blob, files);
    const logicalPath = `${prefix}${logical}`;
    assertSafePath(logicalPath);
    if (!physical) {
      missing.add(logicalPath);
      return;
    }
    missing.delete(logicalPath);
    available.set(logicalPath, {
      path: physical,
      logicalPath,
      name,
      group,
      original,
      ...(blob === undefined ? {} : { blobId: blob }),
    });
  };
  const groups = designSystem?.['assetGroups'];
  if (groups !== undefined && !object(groups))
    return fail('The native structured Claude asset groups must be a dictionary.');
  for (const [groupName, group] of Object.entries(groups ?? {})) {
    if (!object(group) || (group['files'] !== undefined && !object(group['files'])))
      return fail('A native structured Claude asset group is invalid.');
    for (const [fileName, value] of Object.entries(group['files'] ?? {})) {
      if (!object(value)) return fail('A native structured Claude asset record is invalid.');
      const name = typeof value['name'] === 'string' ? value['name'] : fileName;
      add(`assets/${groupName}/${fileName}`, name, groupName, value, value['blob']);
    }
  }
  for (const group of rows(manifest?.['assetGroups'], 'asset group', 512)) {
    for (const entry of rows(group['files'], 'asset', 512)) {
      if (typeof entry['path'] !== 'string')
        return fail('A structured Claude asset requires a package-relative path.');
      // A native blob mapping is authoritative when a UI manifest repeats the logical record.
      if (available.has(`${prefix}${entry['path']}`)) continue;
      add(entry['path'], entry['path'].split('/').at(-1)!, group['name'] ?? null, entry);
    }
  }
  metadata['availableAssets'] = [...available.values()];
  metadata['missingAssets'] = missing.size;
  return missing.size;
}

/** Reconcile native project inventories and optional UI manifests with the files actually selected. */
export function addClaudeStructuredInventory(
  document: DesignDocument,
  prefix: string,
  files: Map<string, IImportFile>,
  metadata: JsonObject,
  diagnostics: DesignDiagnostic[],
): void {
  const nativeFile = files.get(`${prefix}design-system.json`);
  const designSystem = nativeFile ? readJson(nativeFile) : undefined;
  if (designSystem) {
    if (
      designSystem['v'] !== 3 ||
      typeof designSystem['title'] !== 'string' ||
      !designSystem['title']
    )
      return fail('A native Claude design system requires version 3 and a title.');
    metadata['designSystem'] = designSystem;
    metadata['designSystemSource'] = nativeFile!.path;
  }
  const manifestFile = files.get(`${prefix}manifest.json`);
  const manifest = manifestFile ? readJson(manifestFile) : undefined;
  if (manifest) {
    if (
      manifest['manifestVersion'] !== 3 ||
      !Array.isArray(manifest['files']) ||
      manifest['files'].length > 4_096 ||
      !manifest['files'].every((path): path is string => typeof path === 'string')
    )
      return fail('The structured Claude manifest version or file inventory is invalid.');
    for (const path of manifest['files']) assertSafePath(path);
    metadata['manifest'] = manifest;
    metadata['manifestSource'] = manifestFile!.path;
  }
  const missingComponents = addComponents(
    document,
    prefix,
    files,
    manifest,
    manifestFile?.path ?? nativeFile?.path ?? `${prefix}tokens.json`,
  );
  const missingAssets = addAssets(prefix, files, designSystem, manifest, metadata);
  metadata['missingComponents'] = missingComponents;
  if (missingComponents || missingAssets)
    diagnostics.push({
      severity: 'warning',
      code: 'CLAUDE_STRUCTURED_MISSING_FILES',
      path: manifestFile?.path ?? nativeFile?.path,
      message: `${missingComponents} declared components lack individual documentation and remain explicitly marked inventory records. ${missingAssets} declared assets lack selected bytes and were not marked available. HTML previews and shared bundles remain preserved source only.`,
    });
}
