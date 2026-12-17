import type { IDesignDocument } from '../../api/models/IDesignDocument';
import type { IResolvedContextResponse } from '../../api/models/IResolvedContextResponse';
import type { ISchema0 } from '../../api/models/ISchema0';

function object(value: ISchema0 | undefined): value is Record<string, ISchema0> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** Projects known transfer metadata without inferring code, paths or variant implementations. */
export function componentDetails(
  component: IDesignDocument['components'][number],
  assets: IDesignDocument['assetRefs'],
  resolution: IResolvedContextResponse | null,
) {
  const metadata = component.metadata;
  const path =
    typeof metadata['previewPath'] === 'string'
      ? metadata['previewPath']
      : typeof metadata['previewAssetPath'] === 'string'
        ? metadata['previewAssetPath']
        : null;
  const previewAsset = path ? (assets.find((asset) => asset.path === path) ?? null) : null;
  const preview = previewAsset
    ? {
        ...previewAsset,
        previewable: ['image/png', 'image/jpeg', 'image/webp'].includes(previewAsset.mediaType),
      }
    : null;
  const properties = object(metadata['properties']) ? metadata['properties'] : {};
  const definitions = object(properties['componentPropertyDefinitions'])
    ? Object.entries(properties['componentPropertyDefinitions']).map(([name, value]) => ({
        name,
        value,
      }))
    : [];
  const variants = object(properties['variantProperties'])
    ? Object.entries(properties['variantProperties']).map(([name, value]) => ({ name, value }))
    : [];
  const documentedVariants = Array.isArray(metadata['variants'])
    ? metadata['variants'].map((value, index) => ({ id: index, value }))
    : [];
  const byPath = new Map((resolution?.tokens ?? []).map((token) => [token.path, token]));
  const bindings = component.bindings.map((binding) => ({
    ...binding,
    token:
      !binding.contextId || binding.contextId === resolution?.contextId
        ? (byPath.get(binding.tokenPath) ?? null)
        : null,
  }));
  return { preview, definitions, variants, documentedVariants, bindings };
}
