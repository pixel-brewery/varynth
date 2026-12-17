import { defer, firstValueFrom, fromEvent, of, takeUntil, type Observable } from 'rxjs';

/** Cancellation unsubscribes HTTP immediately and rejects late completions through the same lifecycle. */
export async function abortableRequest<T>(source: Observable<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) throw new Error('PLUGIN_CANCELLED');
  const cancelled = defer(() => (signal.aborted ? of(undefined) : fromEvent(signal, 'abort')));
  try {
    const value = await firstValueFrom(source.pipe(takeUntil(cancelled)));
    if (signal.aborted) throw new Error('PLUGIN_CANCELLED');
    return value;
  } catch (error) {
    if (signal.aborted) throw new Error('PLUGIN_CANCELLED', { cause: error });
    throw error;
  }
}
