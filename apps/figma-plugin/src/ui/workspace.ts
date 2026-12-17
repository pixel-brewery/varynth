import { zipSync, strToU8 } from 'fflate';
import type { ButtonElement } from '@pixel-brewery/mosaik-elements-foundation/components/button';
import type { CheckboxElement } from '@pixel-brewery/mosaik-elements-foundation/components/check-box';
import type { MessageElement } from '@pixel-brewery/mosaik-elements-foundation/components/message';
import type { IFigmaInspection } from '../contracts/IFigmaInspection';
import type { IFigmaTransfer } from '../contracts/IFigmaTransfer';
import type { ITransferAsset } from '../contracts/ITransferAsset';
import type { IExportRequest } from '../contracts/IExportRequest';
import { FIGMA_LIMITS } from '../contracts/FigmaLimits';
import { figmaLoc } from './loc.de';
import { isTransferDownload } from './isTransferDownload';

/** Trusted bundled UI. All file/layer names enter through textContent or documented Mosaik properties. */
export function startWorkspace(toggleTheme: () => void): void {
  const read = document.querySelector<ButtonElement>('#inspect')!;
  const exportButton = document.querySelector<ButtonElement>('#export')!;
  const download = document.querySelector<ButtonElement>('#download')!;
  const add = document.querySelector<ButtonElement>('#add-context')!;
  const styles = document.querySelector<CheckboxElement>('#styles')!;
  const components = document.querySelector<CheckboxElement>('#components')!;
  const previews = document.querySelector<CheckboxElement>('#previews')!;
  const message = document.querySelector<MessageElement>('#message')!;
  const busy = document.querySelector('mosaik-busy-state')!;
  const warnings = document.getElementById('warnings')!;
  const profile = document.querySelector<HTMLTemplateElement>('#context-profile')!;
  const emptyCollections = document.querySelector('mosaik-empty-state')!;
  let inspection: IFigmaInspection | null = null;
  const selected = new Set<string>();
  let contexts: IExportRequest['contexts'] = [
    { id: 'context_1', label: `${figmaLoc.contextDefault} 1`, modes: {} },
  ];
  let nextContext = 1;
  let sequence = 0;
  let activeId: string | null = null;
  let ready: { transfer: IFigmaTransfer; assets: ITransferAsset[] } | null = null;
  for (const node of document.querySelectorAll<HTMLElement>('[data-text]')) {
    const key = node.dataset['text'];
    if (key && Object.hasOwn(figmaLoc, key))
      node.textContent = Reflect.get(figmaLoc, key) as string;
  }
  read.label = figmaLoc.inspect;
  exportButton.label = figmaLoc.export;
  download.label = figmaLoc.download;
  add.label = figmaLoc.addContext;
  emptyCollections.header = figmaLoc.collections;
  emptyCollections.content = figmaLoc.noCollections;
  styles.label = figmaLoc.styles;
  components.label = figmaLoc.components;
  previews.label = figmaLoc.previews;
  const theme = document.querySelector<ButtonElement>('#theme')!;
  theme.label = figmaLoc.theme;
  theme.addEventListener('click', toggleTheme);
  const close = document.querySelector<ButtonElement>('#close')!;
  close.label = figmaLoc.close;
  close.addEventListener('click', () =>
    parent.postMessage(
      { pluginMessage: { type: 'close', requestId: `request_${++sequence}` } },
      '*',
    ),
  );
  const show = (
    content: string,
    variant: 'info' | 'warning' | 'danger' | 'success' = 'info',
  ): void => {
    message.content = content;
    message.variant = variant;
    message.hidden = false;
  };
  const invalidateExport = (): void => {
    ready = null;
    download.hidden = true;
    warnings.hidden = true;
    if (message.variant === 'success') message.hidden = true;
  };
  const update = (): void => {
    const chosen =
      inspection?.collections.filter((collection) => selected.has(collection.id)) ?? [];
    const validModes = contexts.every(
      (context) =>
        !!context.label.trim() &&
        chosen.every((collection) =>
          collection.modes.some((mode) => mode.id === context.modes[collection.id]),
        ),
    );
    exportButton.disabled =
      !!activeId ||
      !inspection ||
      !validModes ||
      (!selected.size && !styles.isChecked && !components.isChecked);
    read.disabled = !!activeId;
    add.disabled = !!activeId || contexts.length >= FIGMA_LIMITS.contexts;
    styles.disabled = !!activeId;
    components.disabled = !!activeId || !inspection?.components.length;
    previews.disabled = !!activeId || !components.isChecked;
    busy.hidden = !activeId;
    read.appearance = inspection ? 'plain' : 'solid';
    download.disabled = !!activeId;
    exportButton.appearance = ready ? 'outline' : 'solid';
    for (const field of document.querySelectorAll('mosaik-select')) field.disabled = !!activeId;
    for (const field of document.querySelectorAll('mosaik-textbox')) field.readonly = !!activeId;
    for (const field of document.querySelectorAll<CheckboxElement>('#collections mosaik-checkbox'))
      field.disabled = !!activeId || field.dataset['locked'] === 'true';
    for (const button of document.querySelectorAll<ButtonElement>('#contexts mosaik-button'))
      button.disabled = !!activeId;
  };
  const renderContexts = (): void => {
    const container = document.getElementById('contexts')!;
    container.replaceChildren();
    for (const context of contexts) {
      const card = document.importNode(profile.content, true);
      const panel = card.querySelector('[data-context-fields]')!;
      const label = document.createElement('mosaik-textbox');
      label.label = figmaLoc.contextLabel;
      label.value = context.label;
      label.addEventListener('input', () => {
        context.label = String(label.value ?? '').slice(0, 160);
        invalidateExport();
        update();
      });
      panel.append(label);
      for (const collection of inspection?.collections.filter((item) => selected.has(item.id)) ??
        []) {
        const select = document.createElement('mosaik-select');
        select.label = collection.name;
        select.placeholder = figmaLoc.chooseMode;
        for (const mode of collection.modes) {
          const item = document.createElement('mosaik-select-item');
          item.value = mode.id;
          item.label = mode.name;
          select.append(item);
        }
        select.value = context.modes[collection.id] ?? '';
        select.addEventListener('selectionChanged', () => {
          const value = String(select.value ?? '');
          if (context.modes[collection.id] === value) return;
          context.modes[collection.id] = value;
          invalidateExport();
          update();
        });
        panel.append(select);
      }
      if (contexts.length > 1) {
        const remove = document.createElement('mosaik-button');
        remove.label = figmaLoc.removeContext;
        remove.appearance = 'plain';
        remove.addEventListener('click', () => {
          if (activeId) return;
          contexts = contexts.filter((item) => item.id !== context.id);
          invalidateExport();
          renderContexts();
          update();
        });
        panel.append(remove);
      }
      container.append(card);
    }
  };
  const renderInspection = (): void => {
    if (!inspection) return;
    document.getElementById('source')!.textContent =
      `${inspection.fileName} · ${inspection.pageName} · ${inspection.components.length}`;
    const container = document.getElementById('collections')!;
    container.replaceChildren();
    emptyCollections.hidden = !!inspection.collections.length;
    for (const collection of inspection.collections) {
      const checkbox = document.createElement('mosaik-checkbox');
      checkbox.label = collection.isExtension
        ? `${collection.name} · ${figmaLoc.extended}`
        : collection.name;
      checkbox.disabled = collection.isExtension;
      checkbox.dataset['locked'] = String(collection.isExtension);
      const selectCollection = (): void => {
        if (activeId) {
          checkbox.isChecked = selected.has(collection.id);
          return;
        }
        if (checkbox.isChecked === selected.has(collection.id)) return;
        if (checkbox.isChecked && selected.size >= FIGMA_LIMITS.collections) {
          checkbox.isChecked = false;
          show(figmaLoc.limit, 'warning');
          return;
        }
        if (checkbox.isChecked) selected.add(collection.id);
        else {
          selected.delete(collection.id);
          for (const context of contexts) delete context.modes[collection.id];
        }
        invalidateExport();
        renderContexts();
        update();
      };
      checkbox.addEventListener('checked', selectCollection);
      checkbox.addEventListener('unchecked', selectCollection);
      container.append(checkbox);
    }
    components.isChecked = false;
    previews.isChecked = false;
    styles.isChecked = false;
    document.getElementById('choices')!.hidden = false;
    renderContexts();
    update();
  };
  const send = (type: 'inspect' | 'export', request?: IExportRequest): void => {
    if (activeId) return;
    activeId = `request_${++sequence}`;
    invalidateExport();
    message.hidden = true;
    busy.header = type === 'inspect' ? figmaLoc.working : figmaLoc.exporting;
    update();
    parent.postMessage(
      { pluginMessage: { type, requestId: activeId, ...(request ? { request } : {}) } },
      '*',
    );
  };
  read.addEventListener('click', () => send('inspect'));
  add.addEventListener('click', () => {
    if (activeId || contexts.length >= FIGMA_LIMITS.contexts) return;
    contexts.push({
      id: `context_${++nextContext}`,
      label: `${figmaLoc.contextDefault} ${nextContext}`,
      modes: {},
    });
    invalidateExport();
    renderContexts();
    update();
  });
  const updateOptions = (): void => {
    invalidateExport();
    update();
  };
  for (const checkbox of [styles, components, previews]) {
    checkbox.addEventListener('checked', updateOptions);
    checkbox.addEventListener('unchecked', updateOptions);
  }
  exportButton.addEventListener('click', () => {
    if (exportButton.disabled || !inspection) return;
    send('export', {
      collectionIds: [...selected],
      contexts: contexts.map((context) => ({ ...context, modes: { ...context.modes } })),
      includeStyles: styles.isChecked === true,
      includeComponents: components.isChecked === true,
      includePreviews: previews.isChecked === true && components.isChecked === true,
      componentIds:
        components.isChecked === true ? inspection.components.map((component) => component.id) : [],
    });
  });
  download.addEventListener('click', () => {
    if (!ready || activeId) return;
    const entries: Record<string, Uint8Array> = {
      'varynth.figma.json': strToU8(JSON.stringify(ready.transfer)),
    };
    for (const asset of ready.assets) entries[asset.path] = asset.bytes;
    const bytes = zipSync(entries, { level: 6 });
    const url = URL.createObjectURL(
      new Blob([Uint8Array.from(bytes)], { type: 'application/zip' }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'varynth-figma-transfer.zip';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  });
  window.addEventListener('message', (event: MessageEvent<unknown>) => {
    if (
      event.source !== parent ||
      !event.data ||
      typeof event.data !== 'object' ||
      !('pluginMessage' in event.data)
    )
      return;
    const data: unknown = event.data.pluginMessage;
    if (
      !data ||
      typeof data !== 'object' ||
      !('requestId' in data) ||
      data.requestId !== activeId ||
      !('type' in data)
    )
      return;
    activeId = null;
    if (data.type === 'failure') {
      const code = 'code' in data ? data.code : '';
      show(
        code === 'EXPORT_LIMIT'
          ? figmaLoc.limit
          : code === 'MODE_SELECTION_REQUIRED'
            ? figmaLoc.modeRequired
            : code === 'SELECTION_CHANGED'
              ? figmaLoc.changed
              : code === 'EXPORT_TIMEOUT'
                ? figmaLoc.timeout
                : code === 'BUSY'
                  ? figmaLoc.busy
                  : code === 'EXTENDED_COLLECTION_UNSUPPORTED' || code === 'UNSUPPORTED_FIGMA_VALUE'
                    ? figmaLoc.unsupported
                    : figmaLoc.unavailable,
        'warning',
      );
      update();
      return;
    }
    // This channel accepts only the same bundled main's two versioned output shapes.
    if ('value' in data && data.type === 'inspected' && validInspection(data.value)) {
      inspection = data.value;
      selected.clear();
      contexts = [{ id: 'context_1', label: `${figmaLoc.contextDefault} 1`, modes: {} }];
      nextContext = 1;
      renderInspection();
      show(figmaLoc.ready);
    } else if ('value' in data && data.type === 'exported' && isTransferDownload(data.value)) {
      ready = data.value;
      download.hidden = false;
      exportButton.appearance = 'outline';
      download.appearance = 'solid';
      download.variant = 'primary';
      show(figmaLoc.exported, 'success');
      const items = document.getElementById('warning-items')!;
      items.replaceChildren();
      for (const warning of ready.transfer.diagnostics) {
        const item = document.createElement('li');
        item.textContent =
          warning.code === 'PREVIEW_SKIPPED'
            ? figmaLoc.previewSkipped
            : warning.code === 'BINDINGS_BOUNDED'
              ? figmaLoc.bindingsBounded
              : figmaLoc.unsupported;
        items.append(item);
      }
      warnings.hidden = !ready.transfer.diagnostics.length;
    } else show(figmaLoc.unsupported, 'danger');
    update();
  });
  update();
}

function validInspection(value: unknown): value is IFigmaInspection {
  const record = (item: unknown): item is Record<string, unknown> =>
    !!item && typeof item === 'object' && !Array.isArray(item);
  return (
    record(value) &&
    typeof value['fileName'] === 'string' &&
    typeof value['pageName'] === 'string' &&
    Array.isArray(value['collections']) &&
    value['collections'].length <= 128 &&
    value['collections'].every(
      (collection: unknown) =>
        record(collection) &&
        typeof collection['id'] === 'string' &&
        typeof collection['name'] === 'string' &&
        typeof collection['isExtension'] === 'boolean' &&
        Array.isArray(collection['modes']) &&
        collection['modes'].every(
          (mode: unknown) =>
            record(mode) && typeof mode['id'] === 'string' && typeof mode['name'] === 'string',
        ),
    ) &&
    Array.isArray(value['components']) &&
    value['components'].every(
      (component: unknown) =>
        record(component) &&
        typeof component['id'] === 'string' &&
        typeof component['name'] === 'string',
    )
  );
}
