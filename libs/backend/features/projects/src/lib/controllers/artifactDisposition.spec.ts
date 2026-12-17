import { describe, expect, it } from 'vitest';
import { artifactDisposition } from './artifactDisposition.js';

describe('artifactDisposition', () => {
  it('retains a Unicode filename through encoding without header or path injection', () => {
    const header = artifactDisposition('assets/Größe"\r\nInjected: value.png', false);
    expect(header).toMatch(/^attachment; filename="[^"\r\n]*"; filename\*=UTF-8''/);
    expect(header).toContain('Gr%C3%B6%C3%9Fe%22%0D%0AInjected%3A%20value.png');
    expect(header).not.toContain('assets/');
  });
});
