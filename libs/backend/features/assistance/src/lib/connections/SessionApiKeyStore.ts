import { apiCredentialScope } from './apiCredentialScope.js';
import { Injectable } from '@nestjs/common';
import { ApiKeyStoreBase, type IApiKeyCredentialScope } from '@pixel-brewery/synapse-auth';
import { AssistanceError } from '../models/AssistanceError.js';
import type { ApiProvider } from '../models/entities/ApiProvider.js';

/** One backend lifetime only; never serialized, exported or copied into provider settings. */
@Injectable()
export class SessionApiKeyStore extends ApiKeyStoreBase {
  private readonly _keys = new Map<string, string>();

  public override async read(
    scope: IApiKeyCredentialScope,
    signal: AbortSignal,
  ): Promise<string | undefined> {
    signal.throwIfAborted();
    return this._keys.get(this.key(scope));
  }

  public override async write(
    scope: IApiKeyCredentialScope,
    apiKey: string,
    signal: AbortSignal,
  ): Promise<void> {
    signal.throwIfAborted();
    this._keys.set(this.key(scope), apiKey);
  }

  public override async remove(scope: IApiKeyCredentialScope, signal: AbortSignal): Promise<void> {
    signal.throwIfAborted();
    this._keys.delete(this.key(scope));
  }

  public has(provider: ApiProvider): boolean {
    return this._keys.has(this.key(apiCredentialScope(provider)));
  }

  public async require(provider: ApiProvider): Promise<string> {
    const value = await this.read(apiCredentialScope(provider), AbortSignal.timeout(1_000));
    if (!value)
      throw new AssistanceError(
        'connection-required',
        503,
        'Connect an API key for the selected provider in this backend session.',
      );
    return value;
  }

  /** Removes exact secret values from AI output before it can leave the backend. */
  public redact(text: string): string {
    let safe = text;
    for (const value of this._keys.values()) safe = safe.split(value).join('[redacted]');
    return safe;
  }

  public clear(): void {
    this._keys.clear();
  }

  private key(scope: IApiKeyCredentialScope): string {
    return JSON.stringify([
      scope.applicationId,
      scope.accountId,
      scope.driverId,
      scope.instanceId,
      scope.profileId,
    ]);
  }
}
