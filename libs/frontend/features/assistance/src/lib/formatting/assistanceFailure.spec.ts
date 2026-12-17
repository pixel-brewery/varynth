import type { IApiFailure } from '@varynth/frontend-core';
import { describe, expect, it } from 'vitest';
import { assistanceFailure } from './assistanceFailure';

function failure(code: string, status = 503): IApiFailure {
  return {
    success: false,
    status,
    problem: {
      status,
      code,
      title: 'Controlled failure',
      detail: 'Private provider details must not become UI copy.',
    },
  };
}

describe('assistanceFailure', () => {
  it.each([
    ['native-cli-not-found', 'nativeCliNotFound'],
    ['native-status-failed', 'nativeStatusFailed'],
    ['native-unavailable', 'nativeStatusFailed'],
    ['native-login-failed', 'nativeLoginFailed'],
    ['native-policy-unsupported', 'codexScope'],
  ] as const)('distinguishes %s from model or inference failure', (code, expected) => {
    expect(assistanceFailure(failure(code))).toBe(expected);
  });

  it('gives authentication-specific recovery for unsupported methods and occupied login slots', () => {
    expect(assistanceFailure(failure('login-method-unsupported', 422))).toBe(
      'nativeLoginMethodUnsupported',
    );
    expect(assistanceFailure(failure('auth-capacity', 429))).toBe('nativeAuthCapacity');
  });

  it('keeps unknown provider details behind the existing safe fallback', () => {
    expect(assistanceFailure(failure('private-provider-error'))).toBe('providerError');
    expect(assistanceFailure(failure('network-unavailable', 0))).toBe('offline');
  });
});
