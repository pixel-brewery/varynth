import type { IApiFailure } from '@varynth/frontend-core';
import { assistanceLoc } from '../loc/assistance.de';

/** Provider details are deliberately not rendered as user-facing text. */
export function assistanceFailure(failure: IApiFailure): keyof typeof assistanceLoc {
  const code = failure.problem.code;
  if (code === 'api-key-verification-failed') return 'verificationError';
  if (code === 'connection-required') return 'missingConnection';
  if (code === 'native-cli-not-found') return 'nativeCliNotFound';
  if (code === 'native-status-failed' || code === 'native-unavailable') return 'nativeStatusFailed';
  if (code === 'native-login-failed') return 'nativeLoginFailed';
  if (code === 'login-method-unsupported') return 'nativeLoginMethodUnsupported';
  if (code === 'auth-capacity') return 'nativeAuthCapacity';
  if (code === 'native-policy-unsupported') return 'codexScope';
  if (code === 'assistance-cancelled') return 'cancelled';
  if (code === 'cancellation-capacity') return 'cancellationCapacity';
  if (failure.status === 0) return 'offline';
  if (failure.status === 404) return 'authMissing';
  if (failure.status === 409) return 'conflict';
  if (failure.status === 413) return 'contextLimit';
  if (failure.status === 422 || failure.status === 502) return 'invalidRequest';
  if (failure.status === 429) return 'capacity';
  if (failure.status === 504) return 'timeout';
  return 'providerError';
}
