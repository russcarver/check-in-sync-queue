import { SyncAction, SyncEndReason } from 'src/app/background-sync/background-sync.enums';
import type { SyncDecision } from 'src/app/background-sync/background-sync.models';
import {
  LATE_AFTER_HOURS,
  MAX_ATTEMPTS_PER_RUN,
  MILLISECONDS_PER_HOUR
} from 'src/app/background-sync/sync-rules.constants';
import { HttpStatus } from 'src/app/shared/http-status.enums';
import type { ParsedHttpStatus } from 'src/app/shared/http-status.models';

/**
 * Decide what the background sync does after the server answers one request.
 * @param {ParsedHttpStatus} response The parsed status the server returned.
 * @param {number} attemptNumber Which attempt this was for the check-in in this run, starting at 1.
 * @returns {SyncDecision} The action to take, with the end reason when the run stops.
 */
export function decideSyncAction(response: ParsedHttpStatus, attemptNumber: number): SyncDecision {
  if (!response.isKnown) {
    return stop(SyncEndReason.UnexpectedStatus);
  }

  const status: HttpStatus = response.status;
  switch (status) {
    case HttpStatus.Created:
    case HttpStatus.Conflict:
      return { action: SyncAction.RemoveAndContinue };
    case HttpStatus.InternalServerError:
      return attemptNumber < MAX_ATTEMPTS_PER_RUN ? { action: SyncAction.Retry } : stop(SyncEndReason.RetriesExhausted);
    case HttpStatus.TooManyRequests:
      return stop(SyncEndReason.RateLimited);
    case HttpStatus.Unauthorized:
      return { action: SyncAction.StopAndRequireSignIn, endReason: SyncEndReason.SignInRequired };
    default:
      // Every HttpStatus member has a case above, so the compiler rejects this line if a new one is added unhandled.
      return failOnUnhandledStatus(status);
  }
}

/**
 * Check whether a check-in is sent more than 72 hours after it was created.
 * @param {Date} createdAt When the check-in was created.
 * @param {Date} sentAt When the request is sent.
 * @returns {boolean} True when the request must carry the late flag.
 */
export function isSentLate(createdAt: Date, sentAt: Date): boolean {
  return sentAt.getTime() - createdAt.getTime() > LATE_AFTER_HOURS * MILLISECONDS_PER_HOUR;
}

function stop(endReason: SyncEndReason): SyncDecision {
  return { action: SyncAction.Stop, endReason };
}

function failOnUnhandledStatus(status: never): never {
  throw new Error(`No sync rule handles HTTP status ${String(status)}.`);
}
