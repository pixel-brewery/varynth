import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Subject } from 'rxjs';

export interface IPluginInvalidation {
  readonly type: 'plugins.invalidated';
  readonly pluginId: string;
  readonly reason: 'installed' | 'state';
}

/** Advisory invalidations are published only after committed package/state mutations. */
@Injectable()
export class PluginEventsService implements OnModuleDestroy {
  private readonly _events = new Subject<IPluginInvalidation>();
  public readonly events$ = this._events.asObservable();
  public publish(event: IPluginInvalidation): void {
    this._events.next(event);
  }
  public onModuleDestroy(): void {
    this._events.complete();
  }
}
