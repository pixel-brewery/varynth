import type { IResolvedContextResponse } from '../../api/models/IResolvedContextResponse';

/** A bounded diagram of actual direct references; navigation remains in real controls. */
export function focusedTokenGraph(
  selected: IResolvedContextResponse['tokens'][number] | null,
  tokens: IResolvedContextResponse['tokens'],
) {
  if (!selected) return null;
  const paths = new Set(tokens.map((token) => token.path));
  const references = [...new Set(selected.references)].filter((path) => paths.has(path));
  const dependents = tokens
    .filter((token) => token.references.includes(selected.path))
    .map((token) => token.path);
  const outgoing = references.slice(0, 4);
  const incoming = dependents.slice(0, 4);
  const node = (path: string, x: number, y: number, selected: boolean) => ({
    path,
    label: path.length > 16 ? `${path.slice(0, 13)}…` : path,
    x,
    y,
    selected,
  });
  const middle = node(selected.path, 110, 100, true);
  const left = outgoing.map((path, index) => node(path, 0, 20 + index * 50, false));
  const right = incoming.map((path, index) => node(path, 220, 20 + index * 50, false));
  const edges = [
    ...left.map((item) => ({
      key: `out:${item.path}`,
      path: `M 110 114 C 90 114 110 ${item.y + 14} 100 ${item.y + 14}`,
    })),
    ...right.map((item) => ({
      key: `in:${item.path}`,
      path: `M 220 ${item.y + 14} C 200 ${item.y + 14} 220 114 210 114`,
    })),
  ];
  return {
    nodes: [...left, middle, ...right],
    edges,
    limited: references.length > 4 || dependents.length > 4,
  };
}
