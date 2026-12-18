/**
 * What the background sync does after a server response.
 */
export enum SyncAction {
  RemoveAndContinue = 'remove-and-continue',
  Retry = 'retry',
  Stop = 'stop',
  StopAndRequireSignIn = 'stop-and-require-sign-in'
}

/**
 * Why a sync run ended.
 */
export enum SyncEndReason {
  QueueEmpty = 'queue-empty',
  RateLimited = 'rate-limited',
  RetriesExhausted = 'retries-exhausted',
  ServerUnreachable = 'server-unreachable',
  SignInRequired = 'sign-in-required',
  SkippedSignInRequired = 'skipped-sign-in-required',
  UnexpectedStatus = 'unexpected-status'
}
