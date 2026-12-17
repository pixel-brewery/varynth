/** Backend-wide budgets for this optional feature. No work is queued on saturation. */
export const ASSISTANCE_LIMITS = Object.freeze({
  documentBytes: 512 * 1024,
  promptCharacters: 6_000,
  responseBytes: 1024 * 1024,
  requestTimeoutMs: 90_000,
  providerTimeoutMs: 60_000,
  verificationTimeoutMs: 8_000,
  loginTimeoutMs: 300_000,
  maximumRequests: 2,
  maximumAuthOperations: 8,
  maximumRetainedRequests: 128,
  maximumCancellationIntents: 128,
  cancellationIntentTtlMs: 120_000,
  maximumOutputTokens: 12_000,
});
