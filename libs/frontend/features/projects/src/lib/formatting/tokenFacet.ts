/** Visual facets classify actual types and dimension paths without changing token sets. */
export function tokenFacet(type: string, path: string): string {
  if (type === 'color') return 'color';
  if (
    ['fontFamily', 'fontWeight', 'typography'].includes(type) ||
    (type === 'dimension' && /font.*size|typography.*size/i.test(path))
  )
    return 'typography';
  if (type === 'dimension' && /(^|\.)(radius|radii)(\.|$)/i.test(path)) return 'radius';
  if (type === 'dimension' && /(^|\.)(space|spacing|gap|padding)(\.|$)/i.test(path))
    return 'spacing';
  return 'other';
}
