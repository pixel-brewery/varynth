import { FigmaTransferExporter } from './FigmaTransferExporter';
import { parseExportRequest } from './parseExportRequest';
import { FIGMA_LIMITS } from '../contracts/FigmaLimits';

figma.showUI(__html__, { width: 480, height: 720, themeColors: true });
const exporter = new FigmaTransferExporter(figma);
let active = false;
let generation = 0;

figma.ui.onmessage = (message: unknown): void => {
  if (
    !message ||
    typeof message !== 'object' ||
    !('type' in message) ||
    !('requestId' in message) ||
    typeof message.requestId !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,80}$/u.test(message.requestId)
  )
    return;
  const requestId = message.requestId;
  if (message.type === 'close') {
    generation++;
    figma.closePlugin();
    return;
  }
  if (active) {
    figma.ui.postMessage({ type: 'failure', requestId, code: 'BUSY' });
    return;
  }
  if (message.type !== 'inspect' && message.type !== 'export') return;
  const request =
    message.type === 'export' && 'request' in message ? parseExportRequest(message.request) : null;
  if (message.type === 'export' && !request) {
    figma.ui.postMessage({ type: 'failure', requestId, code: 'INVALID_REQUEST' });
    return;
  }
  active = true;
  const current = ++generation;
  const timer = setTimeout(() => {
    if (generation === current) {
      generation++;
      figma.ui.postMessage({ type: 'failure', requestId, code: 'EXPORT_TIMEOUT' });
    }
  }, FIGMA_LIMITS.operationTimeoutMs);
  const work = request
    ? exporter.export(request, () => generation === current)
    : exporter.inspect();
  void work
    .then((value) => {
      if (generation === current)
        figma.ui.postMessage({ type: request ? 'exported' : 'inspected', requestId, value });
    })
    .catch((error: unknown) => {
      if (generation !== current) return;
      const known = [
        'EXPORT_LIMIT',
        'SELECTION_CHANGED',
        'MODE_SELECTION_REQUIRED',
        'EXPORT_CANCELLED',
        'UNSUPPORTED_FIGMA_VALUE',
        'EXTENDED_COLLECTION_UNSUPPORTED',
      ];
      const code =
        error instanceof Error && known.includes(error.message)
          ? error.message
          : 'FIGMA_READ_FAILED';
      figma.ui.postMessage({ type: 'failure', requestId, code });
    })
    .finally(() => {
      clearTimeout(timer);
      active = false;
    });
};
