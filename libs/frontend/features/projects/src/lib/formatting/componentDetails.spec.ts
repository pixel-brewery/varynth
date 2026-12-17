import { describe, expect, it } from 'vitest';
import type { IResolvedContextResponse } from '../../api/models/IResolvedContextResponse';
import { componentDetails } from './componentDetails';

describe('componentDetails', () => {
  it('uses exact referenced Figma preview paths and resolves only bindings in the selected context', () => {
    const asset = {
      id: 'preview-id',
      path: 'assets/previews/component_1.png',
      sha256: 'a'.repeat(64),
      mediaType: 'image/png',
    };
    const token: IResolvedContextResponse['tokens'][number] = {
      id: 'color.action',
      path: 'color.action',
      setId: 'base',
      sourcePath: 'tokens.json',
      type: 'number',
      value: 1,
      rawValue: 1,
      description: '',
      references: [],
    };
    const component = {
      id: 'button',
      name: 'Button',
      metadata: {
        previewPath: asset.path,
        properties: {
          componentPropertyDefinitions: { Label: { type: 'TEXT', defaultValue: 'Continue' } },
          variantProperties: { Size: 'Medium' },
        },
      },
      bindings: [
        { property: 'background', tokenPath: token.path },
        { property: 'darkBackground', tokenPath: token.path, contextId: 'dark' },
      ],
    };
    const result = componentDetails(component, [asset], {
      contextId: 'light',
      tokens: [token],
      diagnostics: [],
    });
    expect(result.preview).toMatchObject({ id: asset.id, previewable: true });
    expect(result.definitions).toEqual([
      { name: 'Label', value: { type: 'TEXT', defaultValue: 'Continue' } },
    ]);
    expect(result.variants).toEqual([{ name: 'Size', value: 'Medium' }]);
    expect(result.bindings[0]?.token).toBe(token);
    expect(result.bindings[1]?.token).toBeNull();
    expect(
      componentDetails(
        { ...component, metadata: { previewPath: 'https://invalid.example/image.png' } },
        [asset],
        null,
      ).preview,
    ).toBeNull();
  });
});
