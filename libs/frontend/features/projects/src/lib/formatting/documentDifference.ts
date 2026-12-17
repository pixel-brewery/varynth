import type { IDesignDocument } from '../../api/models/IDesignDocument';
import { projectsLoc } from '../loc/projects.de';

export interface IDocumentDifference {
  path: string;
  before: unknown;
  after: unknown;
}
export type DocumentDifferences = IDocumentDifference[] & {
  changeCount: number;
  truncated: boolean;
};

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function display(value: unknown): unknown {
  if (value !== null && typeof value === 'object') value = JSON.stringify(value);
  if (typeof value !== 'string' || value.length <= 1000) return value;
  const suffix = `… [${projectsLoc.diffValueTruncated}]`;
  return `${value.slice(0, 1000 - suffix.length)}${suffix}`;
}

function collection(values: unknown[], key: 'id' | 'path'): Map<string, unknown> | null {
  const entries = new Map<string, unknown>();
  for (const value of values) {
    if (!object(value) || typeof value[key] !== 'string' || entries.has(value[key])) return null;
    entries.set(value[key], value);
  }
  return entries;
}

/** A bounded review projection; it never interprets or applies imported content. */
export function documentDifference(
  before: IDesignDocument,
  after: IDesignDocument,
): DocumentDifferences {
  const differences: IDocumentDifference[] = [];
  let changeCount = 0;
  const add = (path: string, left: unknown, right: unknown): void => {
    changeCount++;
    if (differences.length < 200)
      differences.push({ path, before: display(left), after: display(right) });
  };
  const identities = new Set([
    'tokenSets',
    'contexts',
    'components',
    'documents',
    'assetRefs',
    'sourceRefs',
  ]);
  const visit = (left: unknown, right: unknown, path: string, omitReferenceId = false): void => {
    if (Object.is(left, right)) return;
    if (
      left !== undefined &&
      right !== undefined &&
      (Array.isArray(left) !== Array.isArray(right) || object(left) !== object(right))
    ) {
      add(path, left, right);
      return;
    }
    if (Array.isArray(left) || Array.isArray(right)) {
      const first: unknown[] = Array.isArray(left) ? left : [];
      const second: unknown[] = Array.isArray(right) ? right : [];
      if (identities.has(path)) {
        const files = path === 'assetRefs' || path === 'sourceRefs';
        const a = collection(first, files ? 'path' : 'id');
        const b = collection(second, files ? 'path' : 'id');
        if (a && b) {
          for (const key of new Set([...a.keys(), ...b.keys()]))
            visit(a.get(key), b.get(key), `${path}[${key}]`, files);
          return;
        }
      }
      for (let index = 0; index < Math.max(first.length, second.length); index++)
        visit(first[index], second[index], `${path}[${index}]`);
      return;
    }
    if (object(left) || object(right)) {
      const a = object(left) ? left : {};
      const b = object(right) ? right : {};
      for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (omitReferenceId && key === 'id') continue;
        visit(a[key], b[key], path ? `${path}.${key}` : key);
      }
      return;
    }
    add(path, left, right);
  };
  visit(before, after, '');
  return Object.assign(differences, { changeCount, truncated: changeCount > differences.length });
}
