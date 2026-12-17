/* Trusted bootstrap only. Plugin source runs exclusively in its one dedicated Worker. */
(() => {
  'use strict';
  const nonce = location.hash.slice(1);
  const script = document.currentScript;
  if (!script || parent === self || self.origin !== 'null' || !/^[a-f0-9]{64}$/.test(nonce)) return;
  const parentOrigin = new URL(script.src).origin;
  let worker;
  let workerUrl;
  let used = false;
  const post = (message) => parent.postMessage({ ...message, nonce }, parentOrigin);
  const stop = () => {
    worker?.terminate();
    worker = undefined;
    if (workerUrl) URL.revokeObjectURL(workerUrl);
    workerUrl = undefined;
  };
  addEventListener('pagehide', stop);
  addEventListener('message', (event) => {
    if (event.source !== parent || event.origin !== parentOrigin || event.data?.nonce !== nonce)
      return;
    if (event.data.type === 'cancel') {
      stop();
      return;
    }
    if (used || event.data.type !== 'run' || typeof event.data.source !== 'string') return;
    used = true;
    workerUrl = URL.createObjectURL(
      new Blob([`(${workerBootstrap.toString()})()`], { type: 'text/javascript' }),
    );
    // Only this fixed bootstrap is a classic script. Plugin source remains an
    // isolated ES module imported after the opaque-origin check and sealing.
    worker = new Worker(workerUrl, {
      type: 'classic',
      credentials: 'omit',
      name: 'varynth-plugin-transform',
    });
    worker.onerror = () => {
      stop();
      post({ type: 'error', code: 'PLUGIN_WORKER_START_FAILED' });
    };
    worker.onmessage = (message) => {
      if (message.data?.nonce !== nonce) return;
      const data = message.data;
      if (
        data.type === 'result' &&
        typeof data.output === 'string' &&
        new TextEncoder().encode(data.output).byteLength <= 8 * 1024 * 1024
      ) {
        stop();
        post({ type: 'result', output: data.output });
      } else {
        const allowed = [
          'PLUGIN_BOOTSTRAP_FAILED',
          'PLUGIN_SEAL_FAILED',
          'PLUGIN_MODULE_IMPORT_FAILED',
          'PLUGIN_CALLBACK_FAILED',
          'PLUGIN_SERIALIZATION_FAILED',
          'PLUGIN_OUTPUT_LIMIT',
        ];
        const code = allowed.includes(data.code) ? data.code : 'PLUGIN_EXECUTION_FAILED';
        stop();
        post({ type: 'error', code });
      }
    };
    worker.postMessage({ nonce, source: event.data.source, input: event.data.input });
  });
  post({ type: 'ready' });

  function workerBootstrap() {
    'use strict';
    self.onmessage = async (event) => {
      self.onmessage = null;
      const { nonce, source, input: selectedInput } = event.data;
      const send = self.postMessage.bind(self);
      let stage = 'PLUGIN_BOOTSTRAP_FAILED';
      let sourceUrl;
      let revokeUrl;
      try {
        if (self.origin !== 'null') throw new Error('The worker requires an opaque origin.');
        const stringify = JSON.stringify.bind(JSON);
        const encode = TextEncoder.prototype.encode.bind(new TextEncoder());
        const byteLength = Object.getOwnPropertyDescriptor(
          Object.getPrototypeOf(Uint8Array.prototype),
          'byteLength',
        ).get;
        const apply = Reflect.apply;
        const prototypeOf = Object.getPrototypeOf.bind(Object);
        const descriptor = Object.getOwnPropertyDescriptor.bind(Object);
        const createUrl = URL.createObjectURL.bind(URL);
        revokeUrl = URL.revokeObjectURL.bind(URL);
        const SourceBlob = Blob;
        const define = Object.defineProperty.bind(Object);
        // CSP independently denies network imports/connections. Removing these globals
        // prevents subworkers, cross-context channels and direct unbounded output messages.
        stage = 'PLUGIN_SEAL_FAILED';
        for (const name of [
          'postMessage',
          'Worker',
          'SharedWorker',
          'BroadcastChannel',
          'MessageChannel',
          'fetch',
          'XMLHttpRequest',
          'WebSocket',
          'WebTransport',
          'EventSource',
          'importScripts',
          'indexedDB',
          'caches',
          'navigator',
        ]) {
          // Masking only self is insufficient: a module could recover native methods
          // from DedicatedWorkerGlobalScope.prototype. Fail closed if a realm cannot seal them.
          let target = self;
          while (target) {
            if (target === self || descriptor(target, name))
              define(target, name, { value: undefined, writable: false, configurable: false });
            target = prototypeOf(target);
          }
        }
        stage = 'PLUGIN_MODULE_IMPORT_FAILED';
        sourceUrl = createUrl(new SourceBlob([source], { type: 'text/javascript' }));
        const module = await import(sourceUrl);
        stage = 'PLUGIN_CALLBACK_FAILED';
        if (typeof module.default !== 'function') throw new Error('Missing transform.');
        const result = await module.default(selectedInput);
        stage = 'PLUGIN_SERIALIZATION_FAILED';
        const output = stringify(result);
        stage = 'PLUGIN_OUTPUT_LIMIT';
        if (
          typeof output !== 'string' ||
          output.length > 8 * 1024 * 1024 ||
          apply(byteLength, encode(output), []) > 8 * 1024 * 1024
        )
          throw new Error('Output limit.');
        send({ nonce, type: 'result', output });
      } catch {
        send({ nonce, type: 'error', code: stage });
      } finally {
        if (sourceUrl && revokeUrl) revokeUrl(sourceUrl);
      }
    };
  }
})();
