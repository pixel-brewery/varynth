import { FIGMA_LIMITS } from '../contracts/FigmaLimits';
import type { IExportRequest } from '../contracts/IExportRequest';
import type { IFigmaInspection } from '../contracts/IFigmaInspection';
import type { IFigmaTransfer } from '../contracts/IFigmaTransfer';
import type { ITransferAsset } from '../contracts/ITransferAsset';
import type { JsonValue } from '../contracts/JsonValue';
import { exportFigmaPreview } from './exportFigmaPreview';

/** Reads only the local Figma APIs selected by a user command. No document writes or library imports. */
export class FigmaTransferExporter {
  public constructor(private readonly _figma: PluginAPI) {}

  public async inspect(): Promise<IFigmaInspection> {
    const collections = await this._figma.variables.getLocalVariableCollectionsAsync();
    if (collections.length > 128) throw new Error('EXPORT_LIMIT');
    return {
      fileName: this._figma.root.name,
      pageName: this._figma.currentPage.name,
      collections: collections.map((collection) => ({
        id: collection.id,
        name: collection.name,
        isExtension: collection.isExtension,
        modes: collection.modes.map((mode) => ({ id: mode.modeId, name: mode.name })),
      })),
      components: this._figma.currentPage.selection
        .filter((node) => node.type === 'COMPONENT' || node.type === 'COMPONENT_SET')
        .map((node) => ({ id: node.id, name: node.name })),
    };
  }

  public async export(
    request: IExportRequest,
    isCurrent: () => boolean,
  ): Promise<{ transfer: IFigmaTransfer; assets: ITransferAsset[] }> {
    const check = (): void => {
      if (!isCurrent()) throw new Error('EXPORT_CANCELLED');
    };
    check();
    const allCollections = await this._figma.variables.getLocalVariableCollectionsAsync();
    check();
    const collections = request.collectionIds.map((id) => {
      const collection = allCollections.find((item) => item.id === id);
      if (!collection) throw new Error('SELECTION_CHANGED');
      return collection;
    });
    if (collections.some((collection) => collection.isExtension))
      throw new Error('EXTENDED_COLLECTION_UNSUPPORTED');
    for (const context of request.contexts) {
      if (
        Object.keys(context.modes).length !== collections.length ||
        collections.some(
          (collection) =>
            !collection.modes.some((mode) => mode.modeId === context.modes[collection.id]),
        )
      )
        throw new Error('MODE_SELECTION_REQUIRED');
    }
    const variableIds = [...new Set(collections.flatMap((collection) => collection.variableIds))];
    if (variableIds.length > FIGMA_LIMITS.variables) throw new Error('EXPORT_LIMIT');
    const variables: Variable[] = [];
    for (let index = 0; index < variableIds.length; index += 8) {
      check();
      const batch = await Promise.all(
        variableIds
          .slice(index, index + 8)
          .map((id) => this._figma.variables.getVariableByIdAsync(id)),
      );
      for (const variable of batch) {
        if (!variable || !request.collectionIds.includes(variable.variableCollectionId))
          throw new Error('SELECTION_CHANGED');
        variables.push(variable);
      }
    }
    const transfer: IFigmaTransfer = {
      format: 'varynth-figma-transfer',
      version: 1,
      source: {
        fileName: this._figma.root.name,
        pageId: this._figma.currentPage.id,
        pageName: this._figma.currentPage.name,
        exportedAt: new Date().toISOString(),
      },
      contexts: request.contexts.map((context) => ({
        id: context.id,
        label: context.label,
        modes: { ...context.modes },
      })),
      collections: collections.map((collection) => ({
        id: collection.id,
        name: collection.name,
        key: collection.key,
        defaultModeId: collection.defaultModeId,
        modes: collection.modes.map((mode) => ({ id: mode.modeId, name: mode.name })),
      })),
      variables: variables.map((variable) => {
        const modes = [
          ...new Set(
            request.contexts.map((context) => context.modes[variable.variableCollectionId]!),
          ),
        ];
        const valuesByMode: Record<string, JsonValue> = {};
        for (const mode of modes) {
          const value = variable.valuesByMode[mode];
          if (value === undefined) throw new Error('SELECTION_CHANGED');
          valuesByMode[mode] = this.json(value);
        }
        return {
          id: variable.id,
          name: variable.name,
          collectionId: variable.variableCollectionId,
          resolvedType: variable.resolvedType,
          description: variable.description,
          valuesByMode,
          key: variable.key,
          scopes: [...variable.scopes],
          codeSyntax: this.json(variable.codeSyntax),
          hiddenFromPublishing: variable.hiddenFromPublishing,
        };
      }),
      styles: [],
      components: [],
      assets: [],
      diagnostics: [],
      extensions: {
        exporter: 'varynth-development-plugin',
        scope: 'selected-local-collections-and-current-selection',
        previews: 'current-canvas-appearance-not-rendered-for-every-context',
      },
    };
    if (request.includeStyles) {
      const groups = await Promise.all([
        this._figma.getLocalPaintStylesAsync(),
        this._figma.getLocalTextStylesAsync(),
        this._figma.getLocalEffectStylesAsync(),
        this._figma.getLocalGridStylesAsync(),
      ]);
      check();
      if (groups.reduce((count, group) => count + group.length, 0) > FIGMA_LIMITS.styles)
        throw new Error('EXPORT_LIMIT');
      transfer.styles = [
        ...groups[0].map((style) => ({
          id: style.id,
          name: style.name,
          type: 'PAINT',
          description: style.description,
          value: { paints: this.json(style.paints), key: style.key },
        })),
        ...groups[1].map((style) => ({
          id: style.id,
          name: style.name,
          type: 'TEXT',
          description: style.description,
          value: {
            fontName: this.json(style.fontName),
            fontSize: style.fontSize,
            lineHeight: this.json(style.lineHeight),
            letterSpacing: this.json(style.letterSpacing),
            paragraphIndent: style.paragraphIndent,
            paragraphSpacing: style.paragraphSpacing,
            textCase: style.textCase,
            textDecoration: style.textDecoration,
            key: style.key,
          },
        })),
        ...groups[2].map((style) => ({
          id: style.id,
          name: style.name,
          type: 'EFFECT',
          description: style.description,
          value: { effects: this.json(style.effects), key: style.key },
        })),
        ...groups[3].map((style) => ({
          id: style.id,
          name: style.name,
          type: 'GRID',
          description: style.description,
          value: { layoutGrids: this.json(style.layoutGrids), key: style.key },
        })),
      ];
    }
    const assets: ITransferAsset[] = [];
    if (request.includeComponents) {
      const selected = this._figma.currentPage.selection.filter(
        (node): node is ComponentNode | ComponentSetNode =>
          node.type === 'COMPONENT' || node.type === 'COMPONENT_SET',
      );
      if (
        selected.length !== request.componentIds.length ||
        selected.some((node) => !request.componentIds.includes(node.id))
      )
        throw new Error('SELECTION_CHANGED');
      const nodes = new Map<string, ComponentNode | ComponentSetNode>();
      for (const node of selected) {
        nodes.set(node.id, node);
        if (node.type === 'COMPONENT_SET')
          for (const child of node.children)
            if (child.type === 'COMPONENT') nodes.set(child.id, child);
      }
      if (nodes.size > FIGMA_LIMITS.components) throw new Error('EXPORT_LIMIT');
      for (const node of nodes.values()) {
        check();
        const component: IFigmaTransfer['components'][number] = {
          id: node.id,
          name: node.name,
          type: node.type,
          description: node.description,
          properties: {
            key: node.key,
            remote: node.remote,
            componentPropertyDefinitions: this.json(node.componentPropertyDefinitions),
            ...(node.type === 'COMPONENT'
              ? { variantProperties: this.json(node.variantProperties) }
              : {}),
          },
          bindings: this.bindings(node, transfer),
        };
        if (request.includePreviews && assets.length < FIGMA_LIMITS.previews) {
          const bytes = await exportFigmaPreview(node);
          check();
          if (bytes) {
            const path = `assets/previews/component_${assets.length + 1}.png`;
            component.previewPath = path;
            assets.push({ path, bytes });
            transfer.assets.push({ path, mediaType: 'image/png', byteLength: bytes.length });
          } else
            transfer.diagnostics.push({
              code: 'PREVIEW_SKIPPED',
              message: `${node.name}: PNG header, pixel, byte or rendered geometry limits were not satisfied.`,
            });
        } else if (request.includePreviews)
          transfer.diagnostics.push({
            code: 'PREVIEW_SKIPPED',
            message: `${node.name}: preview count/geometry limit reached.`,
          });
        transfer.components.push(component);
      }
    }
    const bytes = this.utf8Bytes(JSON.stringify(transfer));
    if (
      bytes > FIGMA_LIMITS.manifestBytes ||
      bytes + assets.reduce((count, asset) => count + asset.bytes.length, 0) >
        FIGMA_LIMITS.totalBytes
    )
      throw new Error('EXPORT_LIMIT');
    check();
    return { transfer, assets };
  }

  private bindings(
    root: ComponentNode | ComponentSetNode,
    transfer: IFigmaTransfer,
  ): IFigmaTransfer['components'][number]['bindings'] {
    const result: IFigmaTransfer['components'][number]['bindings'] = [];
    const pending: SceneNode[] = [root];
    let visited = 0;
    while (
      pending.length &&
      visited++ < FIGMA_LIMITS.visitedNodesPerComponent &&
      result.length < FIGMA_LIMITS.bindingsPerComponent
    ) {
      const node = pending.pop()!;
      if ('boundVariables' in node && node.boundVariables)
        for (const [property, value] of Object.entries(node.boundVariables)) {
          const aliases: unknown[] = Array.isArray(value) ? value : [value];
          for (const [index, alias] of aliases.entries()) {
            if (
              alias &&
              typeof alias === 'object' &&
              'type' in alias &&
              alias.type === 'VARIABLE_ALIAS' &&
              'id' in alias &&
              typeof alias.id === 'string'
            )
              result.push({
                nodeId: node.id,
                property: `${property}${Array.isArray(value) ? `.${index}` : ''}`,
                variableId: alias.id,
              });
            if (result.length >= FIGMA_LIMITS.bindingsPerComponent) break;
          }
        }
      if ('children' in node) pending.push(...node.children);
    }
    if (pending.length || result.length >= FIGMA_LIMITS.bindingsPerComponent)
      transfer.diagnostics.push({
        code: 'BINDINGS_BOUNDED',
        message: `${root.name}: descendant binding traversal reached its limit; the exported list may be incomplete.`,
      });
    return result.slice(0, FIGMA_LIMITS.bindingsPerComponent);
  }

  private json(value: unknown): JsonValue {
    const encoded = JSON.stringify(value);
    if (encoded === undefined) throw new Error('UNSUPPORTED_FIGMA_VALUE');
    const decoded: unknown = JSON.parse(encoded);
    const json = (item: unknown): item is JsonValue =>
      item === null ||
      ['string', 'boolean'].includes(typeof item) ||
      (typeof item === 'number' && Number.isFinite(item)) ||
      (Array.isArray(item) && item.every(json)) ||
      (typeof item === 'object' && item !== null && Object.values(item).every(json));
    if (!json(decoded)) throw new Error('UNSUPPORTED_FIGMA_VALUE');
    return decoded;
  }
  private utf8Bytes(value: string): number {
    return encodeURIComponent(value).replace(/%[A-F\d]{2}/gi, 'x').length;
  }
}
