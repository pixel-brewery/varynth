import '@angular/compiler';
import { Injector } from '@angular/core';
import type { IApiFailure, IApiResult } from '@varynth/frontend-core';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AssistanceApiClient } from '../../api/services/AssistanceApiClient';
import type { IAssistanceAuthResponse } from '../../api/models/IAssistanceAuthResponse';
import type { IAssistanceConnectionResponse } from '../../api/models/IAssistanceConnectionResponse';
import { AssistanceConnectionsStore } from './AssistanceConnectionsStore';
import { assistanceLoc } from '../loc/assistance.de';
import { ConnectionsSession } from './ConnectionsSession';

// Public native session actions and the real connection cache are exercised without
// rendering API-key/code fields, starting a CLI, contacting a provider or logging in.
vi.mock('@angular/forms/signals', () => ({
  form: () => () => ({ valid: () => false }),
  required: () => undefined,
  maxLength: () => undefined,
}));
vi.mock('@varynth/frontend-core', () => ({ toApiFailure: vi.fn() }));

const codex: IAssistanceConnectionResponse = {
  id: 'codex-native',
  provider: 'codex',
  kind: 'native',
  state: 'not-checked',
  explain: false,
  proposal: false,
  limitation: 'Sign-in and status only.',
  methods: [{ id: 'chatgpt-device', label: 'Device login' }],
};
const openai: IAssistanceConnectionResponse = {
  id: 'openai-api',
  provider: 'openai',
  kind: 'api-key',
  state: 'disconnected',
  explain: true,
  proposal: true,
  limitation: null,
  methods: [],
};
const auth = (
  state: IAssistanceAuthResponse['state'],
  failureCode: string | null = null,
): IAssistanceAuthResponse => ({
  operationId: '14995404-8712-43c8-89d2-2c3a16ccfda0',
  connectionId: 'codex-native',
  state,
  failureCode,
  expiresAt: 1_900_000_000_000,
  interaction: null,
});
const failure = (code: string, status = 503): IApiFailure => ({
  success: false,
  status,
  problem: {
    status,
    code,
    title: 'Controlled native error',
    detail: 'Private provider output is never rendered.',
  },
});
const cleanups: (() => void)[] = [];

async function connections() {
  const api = {
    listAssistanceConnections: vi
      .fn<AssistanceApiClient['listAssistanceConnections']>()
      .mockReturnValue(of({ success: true, status: 200, data: { items: [openai, codex] } })),
    checkAssistanceConnection: vi.fn<AssistanceApiClient['checkAssistanceConnection']>(),
    startAssistanceNativeLogin: vi
      .fn<AssistanceApiClient['startAssistanceNativeLogin']>()
      .mockReturnValue(of({ success: true, status: 200, data: auth('starting') })),
    getAssistanceNativeLogin: vi.fn<AssistanceApiClient['getAssistanceNativeLogin']>(),
    cancelAssistanceNativeLogin: vi
      .fn<AssistanceApiClient['cancelAssistanceNativeLogin']>()
      .mockReturnValue(of({ success: true, status: 200, data: auth('cancelled') })),
  };
  const injector = Injector.create({
    providers: [
      ConnectionsSession,
      AssistanceConnectionsStore,
      { provide: AssistanceApiClient, useValue: api },
    ],
  });
  const session = injector.get(ConnectionsSession);
  cleanups.push(() => {
    session.stop();
    injector.destroy();
  });
  await session.reload();
  await session.select('codex-native');
  return { session, api };
}

afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()));

describe('ConnectionsSession', () => {
  it('does not inspect a native CLI or start sign-in merely by opening and selecting it', async () => {
    const { session, api } = await connections();

    expect(session.selected()?.state).toBe('not-checked');
    expect(api.listAssistanceConnections).toHaveBeenCalledTimes(1);
    expect(api.checkAssistanceConnection).not.toHaveBeenCalled();
    expect(api.startAssistanceNativeLogin).not.toHaveBeenCalled();
  });

  it('distinguishes a reachable CLI with an unsigned-in Varynth profile from missing software', async () => {
    const { session, api } = await connections();
    api.checkAssistanceConnection.mockReturnValue(
      of({ success: true, status: 200, data: { ...codex, state: 'disconnected' } }),
    );

    await session.check();

    expect(session.notice()).toBe(assistanceLoc.nativeUnauthenticatedNotice);
    expect(session.selectedCard()?.stateLabel).toBe(assistanceLoc.nativeUnauthenticated);
    expect(session.error()).toBeNull();
    expect(session.canLogin()).toBe(true);
    expect(session.selected()).toMatchObject({ explain: false, proposal: false });
    expect(api.startAssistanceNativeLogin).not.toHaveBeenCalled();
  });

  it('stays busy and keeps the selection while an explicit check is pending', async () => {
    const { session, api } = await connections();
    const pending = new Subject<IApiResult<IAssistanceConnectionResponse>>();
    api.checkAssistanceConnection.mockReturnValue(pending);

    const checking = session.check();
    expect(session.busy()).toBe(true);
    expect(session.canCheck()).toBe(false);
    await session.select('openai-api');
    expect(session.selected()?.id).toBe('codex-native');

    pending.next({ success: true, status: 200, data: { ...codex, state: 'connected' } });
    pending.complete();
    await checking;

    expect(session.busy()).toBe(false);
    expect(session.notice()).toBe(assistanceLoc.nativeAuthenticatedNotice);
  });

  it('shows localized native status feedback when a probe rejects unexpectedly', async () => {
    const { session, api } = await connections();
    api.checkAssistanceConnection.mockReturnValue(
      throwError(() => new Error('Controlled transport failure')),
    );

    await session.check();

    expect(session.error()).toBe(assistanceLoc.nativeStatusFailed);
    expect(session.canCheck()).toBe(true);
  });

  it('keeps a missing-CLI explanation and uncertain cached status when the subsequent list reload also fails', async () => {
    const { session, api } = await connections();
    api.checkAssistanceConnection.mockReturnValueOnce(
      of({ success: true, status: 200, data: { ...codex, state: 'connected' } }),
    );
    await session.check();
    api.checkAssistanceConnection.mockReturnValue(of(failure('native-cli-not-found')));
    api.listAssistanceConnections.mockReturnValue(of(failure('offline', 0)));

    await session.check();

    expect(session.error()).toBe(assistanceLoc.nativeCliNotFound);
    expect(session.notice()).toBeNull();
    expect(session.selected()?.state).toBe('unavailable');
    expect(session.selectedCard()?.stateLabel).toBe(assistanceLoc.nativeStatusUnavailable);
    expect(session.selected()).toMatchObject({ explain: false, proposal: false });
  });

  it.each([
    ['native-cli-not-found', assistanceLoc.nativeCliNotFound],
    ['native-status-failed', assistanceLoc.nativeStatusFailed],
    ['native-login-failed', assistanceLoc.nativeLoginFailed],
    ['private-provider-output-with-a-controlled-secret', assistanceLoc.nativeLoginFailed],
  ] as const)(
    'shows only safe localized guidance for terminal auth failure %s',
    async (code, expected) => {
      const { session, api } = await connections();
      api.startAssistanceNativeLogin.mockReturnValue(
        of({ success: true, status: 200, data: auth('failed', code) }),
      );

      await session.login('chatgpt-device');

      expect(session.auth()?.state).toBe('failed');
      expect(session.authFailure()).toBe(expected);
      expect(session.authFailure()).not.toContain(code);
      expect(session.canLogin()).toBe(true);
    },
  );

  it('retains confirmed sign-in but surfaces failure to load its latest connection state', async () => {
    const { session, api } = await connections();
    await session.login('chatgpt-device');
    api.getAssistanceNativeLogin.mockReturnValue(
      of({ success: true, status: 200, data: auth('succeeded') }),
    );
    api.listAssistanceConnections.mockReturnValue(of(failure('offline', 0)));

    await session.refreshLogin();

    expect(session.auth()?.state).toBe('succeeded');
    expect(session.error()).toBe(assistanceLoc.nativeLoginReloadFailed);
    expect(session.selected()?.state).toBe('not-checked');
    expect(session.selected()).toMatchObject({ explain: false, proposal: false });
  });

  it('clears an earlier status error after a successful auth refresh without enabling Codex inference', async () => {
    const { session, api } = await connections();
    await session.login('chatgpt-device');
    api.getAssistanceNativeLogin.mockReturnValueOnce(of(failure('native-status-failed')));
    await session.refreshLogin();
    expect(session.error()).toBe(assistanceLoc.nativeStatusFailed);
    api.getAssistanceNativeLogin.mockReturnValue(
      of({ success: true, status: 200, data: auth('succeeded') }),
    );
    api.listAssistanceConnections.mockReturnValue(
      of({
        success: true,
        status: 200,
        data: { items: [openai, { ...codex, state: 'connected' }] },
      }),
    );

    await session.refreshLogin();

    expect(session.error()).toBeNull();
    expect(session.selectedCard()?.stateLabel).toBe(assistanceLoc.nativeAuthenticated);
    expect(session.selected()).toMatchObject({
      state: 'connected',
      explain: false,
      proposal: false,
    });
  });

  it('does not revive an auth operation from a late refresh after the session stops', async () => {
    const { session, api } = await connections();
    await session.login('chatgpt-device');
    const pending = new Subject<IApiResult<IAssistanceAuthResponse>>();
    api.getAssistanceNativeLogin.mockReturnValue(pending);
    const refreshing = session.refreshLogin();
    session.stop();
    session.stop();

    pending.next({ success: true, status: 200, data: auth('succeeded') });
    pending.complete();
    await refreshing;

    expect(session.auth()).toBeNull();
    expect(api.listAssistanceConnections).toHaveBeenCalledTimes(1);
    expect(api.cancelAssistanceNativeLogin).toHaveBeenCalledExactlyOnceWith({
      operationId: auth('starting').operationId,
    });
  });
});
