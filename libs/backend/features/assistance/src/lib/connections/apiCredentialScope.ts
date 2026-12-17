import type { IApiKeyCredentialScope } from '@pixel-brewery/synapse-auth';
import type { ApiProvider } from '../models/entities/ApiProvider.js';

export function apiCredentialScope(provider: ApiProvider): IApiKeyCredentialScope {
  return {
    applicationId: 'varynth',
    accountId: 'local',
    driverId: provider,
    instanceId: `${provider}-api`,
    profileId: `varynth-local-${provider}-api`,
  };
}
