import { describe, expect, it } from 'vitest';
import { parseAssistantDocument } from './parseAssistantDocument';

function fixture() {
  return {
    schemaVersion: 1,
    tokenSets: [
      {
        id: 'base',
        name: 'Base',
        path: 'tokens/base.json',
        document: {
          space: {
            $type: 'dimension',
            $value: { value: 8, unit: 'px' },
            $extensions: { 'example.vendor': { untouched: true } },
          },
        },
      },
    ],
    resolver: {
      version: '2025.10',
      resolutionOrder: [{ $ref: '#/sets/base' }],
      sets: { base: { sources: [{ $ref: 'tokens/base.json' }] } },
    },
    contexts: [{ id: 'light', label: 'Light', inputs: {} }],
    components: [
      {
        id: 'button',
        name: 'Button',
        metadata: {},
        bindings: [{ property: 'padding', tokenPath: 'space' }],
      },
    ],
    documents: [{ id: 'guide', title: 'Guide', markdown: 'Unexecuted text.' }],
    assetRefs: [],
    sourceRefs: [],
    extensions: { 'example.source': { preserved: [true, 3, null] } },
  };
}

describe('parseAssistantDocument', () => {
  it('accepts the generated document shape without changing original extensions or importing executable code', () => {
    const value = fixture();
    value.documents[0]!.markdown = '<script>throw new Error("must remain text")</script>';
    expect(parseAssistantDocument(JSON.stringify(value))).toEqual(value);
  });

  it('rejects malformed editor JSON and incomplete nested values before enabling an AI request', () => {
    expect(parseAssistantDocument('{')).toBeNull();
    expect(parseAssistantDocument('null')).toBeNull();
    expect(parseAssistantDocument('{"schemaVersion":1}')).toBeNull();
    const value = fixture();
    const invalid = {
      ...value,
      components: [{ ...value.components[0], bindings: [{ property: 'padding', tokenPath: 8 }] }],
    };
    expect(parseAssistantDocument(JSON.stringify(invalid))).toBeNull();
  });

  it('rejects prototype-shaped data, nonfinite JSON numbers and excessive nesting without touching object prototypes', () => {
    const value = fixture();
    const text = JSON.stringify(value);
    expect(
      parseAssistantDocument(
        text.replace('"preserved":[true,3,null]', '"__proto__":{"polluted":true}'),
      ),
    ).toBeNull();
    expect(parseAssistantDocument(text.replace('"value":8', '"value":1e999'))).toBeNull();
    expect(
      parseAssistantDocument(
        text.replace(
          '"preserved":[true,3,null]',
          '"preserved":' + '['.repeat(90) + '0' + ']'.repeat(90),
        ),
      ),
    ).toBeNull();
    expect(Object.prototype).not.toHaveProperty('polluted');
  });

  it('bounds the selected context by UTF-8 bytes rather than assuming one byte per character', () => {
    const value = fixture();
    value.documents[0]!.markdown = '🎨'.repeat(140_000);
    expect(parseAssistantDocument(JSON.stringify(value))).toBeNull();
  });
});
