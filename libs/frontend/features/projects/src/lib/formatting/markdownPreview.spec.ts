import { describe, expect, it } from 'vitest';
import { markdownPreview } from './markdownPreview';

describe('markdownPreview', () => {
  it('separates readable blocks while keeping imported HTML, links and code as inert text', () => {
    const result = markdownPreview(
      '# Decisions\n\nFirst paragraph.\nStill the same paragraph.\n\n## Rules\n- Keep meaning\n\n```html\n<script>window.attacked=true</script>\n```\n\n<img src=x onerror=attack()>\n[External link](https://invalid.example)',
    );
    expect(result.blocks).toEqual([
      { kind: 'heading', level: 1, text: 'Decisions' },
      { kind: 'paragraph', level: 0, text: 'First paragraph.\nStill the same paragraph.' },
      { kind: 'heading', level: 2, text: 'Rules' },
      { kind: 'list', level: 0, text: 'Keep meaning' },
      { kind: 'code', level: 0, text: '<script>window.attacked=true</script>' },
      {
        kind: 'paragraph',
        level: 0,
        text: '<img src=x onerror=attack()>\n[External link](https://invalid.example)',
      },
    ]);
    expect(result.truncated).toBe(false);
  });

  it('bounds rendered text without mutating a large editable document', () => {
    const document = '# Large document\n\n' + 'Source text '.repeat(20000);
    const result = markdownPreview(document);
    expect(result.truncated).toBe(true);
    expect(
      result.blocks.reduce((total, block) => total + block.text.length, 0),
    ).toBeLessThanOrEqual(200000);
    expect(document.length).toBeGreaterThan(200000);
    expect(
      markdownPreview(Array.from({ length: 600 }, (_, index) => `# Heading ${index}`).join('\n'))
        .blocks,
    ).toHaveLength(500);
  });

  it('keeps the pending paragraph as block 500 without exceeding the budget for a following heading or list', () => {
    const headings = Array.from({ length: 499 }, (_, index) => `# Heading ${index}`).join('\n');
    for (const next of ['# Beyond the budget', '- Beyond the budget']) {
      const result = markdownPreview(`${headings}\nPending paragraph\n${next}`);
      expect(result.blocks).toHaveLength(500);
      expect(result.blocks[499]).toEqual({
        kind: 'paragraph',
        level: 0,
        text: 'Pending paragraph',
      });
      expect(result.blocks.some((block) => block.text === 'Beyond the budget')).toBe(false);
      expect(result.truncated).toBe(true);
    }
  });
});
