import type { JsonValue } from './JsonValue';

/** Portable data-only transfer v1. The backend validates this boundary independently before import. */
export interface IFigmaTransfer {
  format: 'varynth-figma-transfer';
  version: 1;
  source: { fileName: string; pageId: string; pageName: string; exportedAt: string };
  contexts: { id: string; label: string; modes: Record<string, string> }[];
  collections: {
    id: string;
    name: string;
    modes: { id: string; name: string }[];
    key: string;
    defaultModeId: string;
  }[];
  variables: {
    id: string;
    name: string;
    collectionId: string;
    resolvedType: string;
    description: string;
    valuesByMode: Record<string, JsonValue>;
    key: string;
    scopes: string[];
    codeSyntax: JsonValue;
    hiddenFromPublishing: boolean;
  }[];
  styles: {
    id: string;
    name: string;
    type: string;
    description: string;
    value: Record<string, JsonValue>;
  }[];
  components: {
    id: string;
    name: string;
    type: 'COMPONENT' | 'COMPONENT_SET';
    description: string;
    properties: Record<string, JsonValue>;
    bindings: { nodeId: string; property: string; variableId: string }[];
    previewPath?: string;
  }[];
  assets: { path: string; mediaType: 'image/png'; byteLength: number }[];
  diagnostics: { code: string; message: string }[];
  extensions: Record<string, JsonValue>;
}
