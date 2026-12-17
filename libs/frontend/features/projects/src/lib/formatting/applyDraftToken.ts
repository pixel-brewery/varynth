import type { IDesignDocument } from '../../api/models/IDesignDocument';
import type { ISchema0 } from '../../api/models/ISchema0';
import { parseTokenText } from './tokenValue';

/** Applies editor syntax only to a cloned working document, never to saved state. */
export function applyDraftToken(
  document: IDesignDocument,
  setId: string,
  path: string,
  text: string,
): boolean {
  let current: ISchema0 | undefined = document.tokenSets.find((set) => set.id === setId)?.document;
  for (const segment of path.split('.')) {
    if (
      !current ||
      typeof current !== 'object' ||
      Array.isArray(current) ||
      !Object.hasOwn(current, segment)
    )
      return false;
    current = current[segment];
  }
  if (
    !current ||
    typeof current !== 'object' ||
    Array.isArray(current) ||
    current['$value'] === undefined
  )
    return false;
  try {
    current['$value'] = parseTokenText(text, current['$value']);
    return true;
  } catch {
    return false;
  }
}
