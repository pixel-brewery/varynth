import { describe, expect, it } from 'vitest';
import type { IResolvedContextResponse } from '../../api/models/IResolvedContextResponse';
import { focusedTokenGraph } from './focusedTokenGraph';

const token = (
  path: string,
  references: string[] = [],
): IResolvedContextResponse['tokens'][number] => ({
  id: path,
  path,
  type: 'number',
  value: 1,
  rawValue: 1,
  setId: 'base',
  sourcePath: 'tokens.json',
  description: '',
  references,
});

describe('focusedTokenGraph', () => {
  it('shows only actual bounded reference edges and reverse dependencies', () => {
    const sources = Array.from({ length: 5 }, (_, index) => token(`source.${index}`));
    const selected = token('selected', [
      ...sources.map((entry) => entry.path),
      sources[0]!.path,
      '#/missing/$value',
    ]);
    const dependent = token('dependent', ['selected']);
    const graph = focusedTokenGraph(selected, [...sources, selected, dependent])!;
    expect(graph.nodes.map((node) => node.path)).toEqual([
      'source.0',
      'source.1',
      'source.2',
      'source.3',
      'selected',
      'dependent',
    ]);
    expect(graph.edges).toHaveLength(5);
    expect(graph.limited).toBe(true);
  });
});
