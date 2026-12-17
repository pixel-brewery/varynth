import { ProviderApiKeyVerifier } from './ProviderApiKeyVerifier.js';
import { join } from 'node:path';
import { ApiKeyAuthDriver, ApiKeyVerifierBase, AuthManager } from '@pixel-brewery/synapse-auth';
import type { IAiInstance } from '@pixel-brewery/synapse-core';
import { ProfileAccessCoordinator } from '@pixel-brewery/synapse-runtime';
import type { ApiProvider } from '../models/entities/ApiProvider.js';
import { SessionApiKeyStore } from './SessionApiKeyStore.js';
import { apiCredentialScope } from './apiCredentialScope.js';
import { SessionProfileStore } from './SessionProfileStore.js';

/** Synapse authentication with memory-only profiles, credentials and generations. */
export class ApiConnections {
  private readonly _access = new ProfileAccessCoordinator(5_000, 4, new SessionProfileStore());
  private readonly _auth = new AuthManager(this._access, {
    defaultTimeoutMs: 20_000,
    statusTimeoutMs: 10_000,
    maxPendingOperations: 2,
    eventCapacity: 16,
  });
  private readonly _driver: ApiKeyAuthDriver;

  public constructor(
    private readonly _store: SessionApiKeyStore,
    private readonly _dataDirectory: string,
    verifier: ApiKeyVerifierBase = new ProviderApiKeyVerifier(),
  ) {
    this._driver = new ApiKeyAuthDriver(_store, verifier);
  }

  public async connect(provider: ApiProvider, apiKey: string): Promise<void> {
    const handle = this._auth.start(this.instance(provider), this._driver, {
      ownerId: 'varynth-local',
      methodId: 'api-key',
    });
    const responses = (async () => {
      for await (const state of handle.events) {
        if (state.state === 'waiting' && state.interaction.type === 'credentials') {
          handle.respond({
            ownerId: 'varynth-local',
            operationId: state.operationId,
            interactionId: state.interaction.id,
            values: { apiKey },
          });
        }
      }
    })();
    try {
      await Promise.all([handle.result, responses]);
    } finally {
      await responses.catch(() => undefined);
    }
  }

  public async status(provider: ApiProvider): Promise<boolean> {
    return (await this._auth.status(this.instance(provider), this._driver)).authenticated;
  }

  public disconnect(provider: ApiProvider): Promise<void> {
    return this._auth.logout(this.instance(provider), this._driver);
  }

  public enter(provider: ApiProvider, abort: () => void): (error?: unknown) => void {
    return this._access.enter(apiCredentialScope(provider).profileId, abort);
  }

  public async dispose(): Promise<void> {
    try {
      await this._auth.dispose();
    } finally {
      this._store.clear();
    }
  }

  private instance(provider: ApiProvider): IAiInstance {
    const scope = apiCredentialScope(provider);
    const root = join(this._dataDirectory, 'assistance', 'api-memory', provider);
    return {
      id: scope.instanceId,
      driverId: provider,
      profile: {
        id: scope.profileId,
        applicationId: scope.applicationId,
        accountId: scope.accountId,
        paths: {
          root,
          home: join(root, 'home'),
          configuration: join(root, 'configuration'),
          credentials: join(root, 'credentials'),
          execution: join(root, 'execution'),
          temporary: join(root, 'temporary'),
        },
      },
    };
  }
}
