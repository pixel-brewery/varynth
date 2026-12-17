import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { IApiFailure } from '@varynth/frontend-core';
import { AssistanceApiClient } from '../../api/services/AssistanceApiClient';
import type { IAssistanceConnectionResponse } from '../../api/models/IAssistanceConnectionResponse';

/** Safe connection metadata shared by both routes. Secrets and native interactions stay in the page-scoped ConnectionsSession. */
@Injectable()
export class AssistanceConnectionsStore {
  private readonly _api = inject(AssistanceApiClient);
  private readonly _items = signal<IAssistanceConnectionResponse[]>([]);
  public readonly items = this._items.asReadonly();
  public async reload(): Promise<IApiFailure | null> {
    const result = await firstValueFrom(this._api.listAssistanceConnections());
    if (!result.success) return result;
    this._items.set(result.data.items);
    return null;
  }
  public accept(value: IAssistanceConnectionResponse): void {
    this._items.update((items) => items.map((item) => (item.id === value.id ? value : item)));
  }
}
