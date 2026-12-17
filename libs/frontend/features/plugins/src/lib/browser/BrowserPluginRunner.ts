import { DOCUMENT, inject, Injectable } from '@angular/core';
import { PluginExecutionPort, type IPluginExecution } from './PluginExecutionPort';

/** Owns one credential-free opaque frame per explicit run and always disposes its worker owner. */
@Injectable()
export class BrowserPluginRunner extends PluginExecutionPort {
  private readonly _document = inject(DOCUMENT);
  private _running = false;
  public get supported(): boolean {
    return (
      !!this._document.defaultView?.Worker &&
      'credentialless' in this._document.createElement('iframe')
    );
  }

  public async run(input: IPluginExecution, signal: AbortSignal): Promise<unknown> {
    if (!this.supported) throw new Error('PLUGIN_ISOLATION_UNAVAILABLE');
    if (this._running) throw new Error('PLUGIN_ALREADY_RUNNING');
    if (
      new TextEncoder().encode(input.source).byteLength > 262_144 ||
      new TextEncoder().encode(JSON.stringify(input.input)).byteLength > 8 * 1024 * 1024
    )
      throw new Error('PLUGIN_INPUT_LIMIT');
    signal.throwIfAborted();
    this._running = true;
    const view = this._document.defaultView!;
    const nonce = [...view.crypto.getRandomValues(new Uint8Array(32))]
      .map((value) => value.toString(16).padStart(2, '0'))
      .join('');
    const frame = this._document.createElement('iframe');
    frame.hidden = true;
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('credentialless', '');
    frame.referrerPolicy = 'no-referrer';
    frame.src = `/plugin-host.html#${nonce}`;
    try {
      return await new Promise<unknown>((resolve, reject) => {
        let sent = false;
        let complete = false;
        const finish = (error?: Error, output?: unknown): void => {
          if (complete) return;
          complete = true;
          clearTimeout(timer);
          view.removeEventListener('message', onMessage);
          signal.removeEventListener('abort', onAbort);
          frame.contentWindow?.postMessage({ type: 'cancel', nonce }, '*');
          frame.remove();
          if (error) reject(error);
          else resolve(output);
        };
        const onAbort = (): void => finish(new Error('PLUGIN_CANCELLED'));
        const onMessage = (event: MessageEvent<unknown>): void => {
          if (
            event.source !== frame.contentWindow ||
            event.origin !== 'null' ||
            !isRecord(event.data) ||
            event.data['nonce'] !== nonce
          )
            return;
          if (event.data['type'] === 'ready' && !sent) {
            sent = true;
            frame.contentWindow?.postMessage(
              { type: 'run', nonce, source: input.source, input: input.input },
              '*',
            );
          } else if (sent && event.data['type'] === 'result') {
            const output = event.data['output'];
            if (
              typeof output !== 'string' ||
              new TextEncoder().encode(output).byteLength > 8 * 1024 * 1024
            )
              return finish(new Error('PLUGIN_OUTPUT_LIMIT'));
            try {
              finish(undefined, JSON.parse(output));
            } catch {
              finish(new Error('PLUGIN_OUTPUT_INVALID'));
            }
          } else if (event.data['type'] === 'error') {
            const code = event.data['code'];
            const allowed = [
              'PLUGIN_WORKER_START_FAILED',
              'PLUGIN_BOOTSTRAP_FAILED',
              'PLUGIN_SEAL_FAILED',
              'PLUGIN_MODULE_IMPORT_FAILED',
              'PLUGIN_CALLBACK_FAILED',
              'PLUGIN_SERIALIZATION_FAILED',
              'PLUGIN_OUTPUT_LIMIT',
            ];
            finish(
              new Error(
                typeof code === 'string' && allowed.includes(code)
                  ? code
                  : 'PLUGIN_EXECUTION_FAILED',
              ),
            );
          }
        };
        const timer = setTimeout(() => finish(new Error('PLUGIN_TIMEOUT')), 3000);
        view.addEventListener('message', onMessage);
        signal.addEventListener('abort', onAbort, { once: true });
        this._document.body.append(frame);
        if (signal.aborted) onAbort();
      });
    } finally {
      frame.remove();
      this._running = false;
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
