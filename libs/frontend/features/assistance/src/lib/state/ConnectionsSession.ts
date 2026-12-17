// #region Imports
import { computed, inject, Injectable, signal } from '@angular/core';
import { form, maxLength, required } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { AssistanceApiClient } from '../../api/services/AssistanceApiClient';
import type { IAssistanceConnectionResponse } from '../../api/models/IAssistanceConnectionResponse';
import type { IAssistanceAuthResponse } from '../../api/models/IAssistanceAuthResponse';
import type { IAssistanceStartNativeLoginRequest } from '../../api/models/IAssistanceStartNativeLoginRequest';
import { AssistanceConnectionsStore } from './AssistanceConnectionsStore';
import { assistanceFailure } from '../formatting/assistanceFailure';
import { assistanceLoc } from '../loc/assistance.de';
// #endregion

/**
 * Page-scoped state of the connections page: selection, transient secrets, the active
 * native sign-in and feedback. Every provider action is explicit; merely visiting or
 * selecting a connection never probes or authenticates a provider.
 */
@Injectable()
export class ConnectionsSession {
  // #region Fields
  private readonly _api = inject(AssistanceApiClient);
  private readonly _connections = inject(AssistanceConnectionsStore);
  private readonly _selected = signal<IAssistanceConnectionResponse['id']>('openai-api');
  private readonly _auth = signal<IAssistanceAuthResponse | null>(null);
  private readonly _error = signal<keyof typeof assistanceLoc | null>(null);
  private readonly _notice = signal<keyof typeof assistanceLoc | null>(null);
  private readonly _operations = signal(0);
  private readonly _key = signal({ apiKey: '' });
  private readonly _response = signal({ code: '' });
  private readonly _keyForm = form(this._key, (path) => {
    required(path.apiKey, { message: assistanceLoc.keyRequired });
    maxLength(path.apiKey, 8_192);
  });
  private readonly _responseForm = form(this._response, (path) => {
    required(path.code);
    maxLength(path.code, 8_192);
  });
  private _stopped = false;
  // #endregion

  // #region Properties
  public readonly selected = computed(
    () =>
      this._connections.items().find((connection) => connection.id === this._selected()) ?? null,
  );
  public readonly cards = computed(() =>
    this._connections.items().map((connection) => ({
      connection,
      selected: connection.id === this._selected(),
      label:
        connection.id === 'openai-api'
          ? assistanceLoc.openai
          : connection.id === 'anthropic-api'
            ? assistanceLoc.anthropic
            : connection.id === 'codex-native'
              ? assistanceLoc.codex
              : assistanceLoc.claude,
      description:
        connection.id === 'codex-native'
          ? assistanceLoc.codexDescription
          : connection.kind === 'api-key'
            ? assistanceLoc.apiDescription
            : assistanceLoc.nativeDescription,
      icon: connection.kind === 'api-key' ? 'link' : 'sparkle',
      stateLabel:
        connection.state === 'connected'
          ? connection.kind === 'native'
            ? assistanceLoc.nativeAuthenticated
            : assistanceLoc.connected
          : connection.state === 'disconnected'
            ? connection.kind === 'native'
              ? assistanceLoc.nativeUnauthenticated
              : assistanceLoc.disconnected
            : connection.state === 'not-checked'
              ? assistanceLoc.unchecked
              : connection.kind === 'native'
                ? assistanceLoc.nativeStatusUnavailable
                : assistanceLoc.unavailable,
      variant:
        connection.state === 'connected'
          ? ('success' as const)
          : connection.state === 'unavailable'
            ? ('warning' as const)
            : ('neutral' as const),
    })),
  );
  public readonly selectedCard = computed(() => this.cards().find((card) => card.selected) ?? null);
  public readonly auth = this._auth.asReadonly();
  public readonly authActive = computed(() =>
    ['starting', 'waiting', 'verifying'].includes(this._auth()?.state ?? ''),
  );
  public readonly authField = computed(() => {
    const fields = this._auth()?.interaction?.fields;
    return fields?.length === 1 ? fields[0]! : null;
  });
  public readonly multipleAuthFields = computed(
    () => (this._auth()?.interaction?.fields.length ?? 0) > 1,
  );
  public readonly authLabel = computed(() => {
    const state = this._auth()?.state;
    return state === 'starting'
      ? assistanceLoc.loginStarting
      : state === 'waiting'
        ? assistanceLoc.loginWaiting
        : state === 'verifying'
          ? assistanceLoc.loginVerifying
          : state === 'succeeded'
            ? assistanceLoc.loginSucceeded
            : state === 'failed'
              ? assistanceLoc.loginFailed
              : assistanceLoc.loginCancelled;
  });
  public readonly authFailure = computed(() => {
    const auth = this._auth();
    if (auth?.state !== 'failed') return null;
    return auth.failureCode === 'native-cli-not-found'
      ? assistanceLoc.nativeCliNotFound
      : auth.failureCode === 'native-status-failed' || auth.failureCode === 'native-unavailable'
        ? assistanceLoc.nativeStatusFailed
        : assistanceLoc.nativeLoginFailed;
  });
  /** True while a provider action runs; reloading the list or selecting does not count. */
  public readonly busy = computed(() => this._operations() > 0);
  public readonly error = computed(() => {
    const key = this._error();
    return key ? assistanceLoc[key] : null;
  });
  public readonly notice = computed(() => {
    const key = this._notice();
    return key ? assistanceLoc[key] : null;
  });
  public readonly noticeVariant = computed(() =>
    this._notice() === 'nativeUnauthenticatedNotice' ? ('info' as const) : ('success' as const),
  );
  public readonly canConnect = computed(
    () => this.selected()?.kind === 'api-key' && this._keyForm().valid() && !this.busy(),
  );
  public readonly canCheck = computed(
    () => !!this.selected() && !this.busy() && !this.authActive(),
  );
  public readonly canDisconnect = computed(
    () => this.selected()?.state === 'connected' && !this.busy(),
  );
  public readonly canLogin = computed(
    () => this.selected()?.kind === 'native' && !this.busy() && !this.authActive(),
  );
  public readonly canRefreshLogin = computed(() => !!this._auth() && !this.busy());
  public readonly canCancelLogin = computed(() => this.authActive() && !this.busy());
  public readonly canRespond = computed(
    () =>
      !!this.authField() &&
      this._auth()?.state === 'waiting' &&
      this._responseForm().valid() &&
      !this.busy(),
  );

  public get keyForm() {
    return this._keyForm;
  }
  public get responseForm() {
    return this._responseForm;
  }
  // #endregion

  // #region Methods
  /** Clears transient secrets and cancels a sign-in still in progress; late replies are ignored. */
  public stop(): void {
    if (this._stopped) return;
    this._stopped = true;
    this._key.set({ apiKey: '' });
    this._response.set({ code: '' });
    const auth = this._auth();
    if (auth && this.authActive())
      void firstValueFrom(
        this._api.cancelAssistanceNativeLogin({ operationId: auth.operationId }),
      ).catch(() => undefined);
    this._auth.set(null);
  }

  public async reload(): Promise<void> {
    try {
      const failure = await this._connections.reload();
      this._error.set(failure ? assistanceFailure(failure) : null);
    } catch {
      this._error.set('offline');
    }
  }

  public async select(id: IAssistanceConnectionResponse['id']): Promise<void> {
    if (this.busy()) return;
    if (this.authActive()) await this.cancelAuth();
    if (this.authActive()) return;
    this._selected.set(id);
    this._auth.set(null);
    this._key.set({ apiKey: '' });
    this._response.set({ code: '' });
    this.resetFeedback();
  }

  public connect(): Promise<void> {
    return this.track(() => this.connectKey(), 'providerError');
  }

  public check(): Promise<void> {
    return this.track(
      () => this.probe(),
      this.selected()?.kind === 'native' ? 'nativeStatusFailed' : 'providerError',
    );
  }

  public disconnect(): Promise<void> {
    return this.track(() => this.disconnectSelected(), 'providerError');
  }

  public login(methodId: IAssistanceStartNativeLoginRequest['methodId']): Promise<void> {
    return this.track(() => this.startLogin(methodId), 'nativeLoginFailed');
  }

  public refreshLogin(): Promise<void> {
    return this.track(() => this.refreshAuth(), 'nativeLoginFailed');
  }

  public cancelLogin(): Promise<void> {
    return this.track(() => this.cancelAuth(), 'nativeLoginFailed');
  }

  public respond(): Promise<void> {
    return this.track(() => this.respondToLogin(), 'nativeLoginFailed');
  }

  /** Counts a provider action as busy and turns an unexpected rejection into safe feedback. */
  private async track(
    work: () => Promise<void>,
    failure: keyof typeof assistanceLoc,
  ): Promise<void> {
    this._operations.update((count) => count + 1);
    try {
      await work();
    } catch {
      this._error.set(failure);
    } finally {
      this._operations.update((count) => count - 1);
    }
  }

  private async connectKey(): Promise<void> {
    const connection = this.selected();
    if (!connection || connection.kind !== 'api-key') return;
    this.resetFeedback();
    try {
      const result = await firstValueFrom(
        this._api.connectAssistanceApiKey({
          connectionId: connection.id,
          body: { apiKey: this._key().apiKey.trim() },
        }),
      );
      if (result.success) {
        this._connections.accept(result.data);
        this._notice.set('connectedNotice');
      } else this._error.set(assistanceFailure(result));
    } finally {
      this._key.set({ apiKey: '' });
    }
  }

  private async probe(): Promise<void> {
    const connection = this.selected();
    if (!connection) return;
    this.resetFeedback();
    const result = await firstValueFrom(
      this._api.checkAssistanceConnection({ connectionId: connection.id }),
    );
    if (result.success) {
      this._connections.accept(result.data);
      if (result.data.kind === 'native' && result.data.state === 'unavailable')
        this._error.set('nativeStatusFailed');
      else
        this._notice.set(
          result.data.kind === 'native' && result.data.state === 'connected'
            ? 'nativeAuthenticatedNotice'
            : result.data.kind === 'native' && result.data.state === 'disconnected'
              ? 'nativeUnauthenticatedNotice'
              : 'checkedNotice',
        );
    } else {
      this._error.set(assistanceFailure(result));
      if (connection.kind === 'native')
        this._connections.accept({ ...connection, state: 'unavailable' });
      await this._connections.reload().catch(() => undefined);
    }
  }

  private async disconnectSelected(): Promise<void> {
    const connection = this.selected();
    if (!connection) return;
    this.resetFeedback();
    const result = await firstValueFrom(
      this._api.disconnectAssistanceConnection({ connectionId: connection.id }),
    );
    if (result.success) {
      this._connections.accept(result.data);
      this._notice.set('disconnectNotice');
    } else this._error.set(assistanceFailure(result));
    this._key.set({ apiKey: '' });
  }

  private async startLogin(
    methodId: IAssistanceStartNativeLoginRequest['methodId'],
  ): Promise<void> {
    const connection = this.selected();
    if (!connection || connection.kind !== 'native') return;
    this.resetFeedback();
    this._response.set({ code: '' });
    const result = await firstValueFrom(
      this._api.startAssistanceNativeLogin({ connectionId: connection.id, body: { methodId } }),
    );
    if (result.success) {
      if (this._stopped) {
        await firstValueFrom(
          this._api.cancelAssistanceNativeLogin({ operationId: result.data.operationId }),
        );
        return;
      }
      this._auth.set(result.data);
    } else this._error.set(assistanceFailure(result));
  }

  private async refreshAuth(): Promise<void> {
    const auth = this._auth();
    if (!auth) return;
    this.resetFeedback();
    const result = await firstValueFrom(
      this._api.getAssistanceNativeLogin({ operationId: auth.operationId }),
    );
    if (this._stopped || this._auth()?.operationId !== auth.operationId) return;
    if (result.success) {
      this._auth.set(result.data);
      if (result.data.state === 'succeeded') {
        try {
          const failure = await this._connections.reload();
          if (!this._stopped && failure) this._error.set('nativeLoginReloadFailed');
        } catch {
          if (!this._stopped) this._error.set('nativeLoginReloadFailed');
        }
      }
    } else this._error.set(assistanceFailure(result));
  }

  private async cancelAuth(): Promise<void> {
    const auth = this._auth();
    if (!auth) return;
    this.resetFeedback();
    const result = await firstValueFrom(
      this._api.cancelAssistanceNativeLogin({ operationId: auth.operationId }),
    );
    if (result.success) this._auth.set(result.data);
    else this._error.set(assistanceFailure(result));
    this._response.set({ code: '' });
  }

  private async respondToLogin(): Promise<void> {
    const auth = this._auth();
    const field = this.authField();
    if (!auth?.interaction || !field) return;
    this.resetFeedback();
    try {
      const result = await firstValueFrom(
        this._api.respondAssistanceNativeLogin({
          operationId: auth.operationId,
          body: {
            interactionId: auth.interaction.id,
            values: { [field.id]: this._response().code.trim() },
          },
        }),
      );
      if (result.success) this._auth.set(result.data);
      else this._error.set(assistanceFailure(result));
    } finally {
      this._response.set({ code: '' });
    }
  }

  private resetFeedback(): void {
    this._error.set(null);
    this._notice.set(null);
  }
  // #endregion
}
