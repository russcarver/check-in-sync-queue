import { SyncEndReason } from 'src/app/background-sync/background-sync.enums';
import { MAX_ATTEMPTS_PER_RUN } from 'src/app/background-sync/sync-rules.constants';
import { HttpStatus } from 'src/app/shared/http-status.enums';

export const END_REASON_LABELS: Readonly<Record<SyncEndReason, string>> = {
  [SyncEndReason.QueueEmpty]: 'queue empty',
  [SyncEndReason.RateLimited]: 'rate limited (429), check-in kept',
  [SyncEndReason.RetriesExhausted]: `${MAX_ATTEMPTS_PER_RUN} attempts failed with 500, check-in kept`,
  [SyncEndReason.ServerUnreachable]: 'server unreachable (no responses left), check-in kept',
  [SyncEndReason.SignInRequired]: 'sign-in required (401), check-in kept, app now needs sign-in',
  [SyncEndReason.SkippedSignInRequired]: 'skipped, app needs sign-in',
  [SyncEndReason.UnexpectedStatus]: 'unexpected status, check-in kept'
};

export const EMPTY_QUEUE_LABEL: string = '(empty)';
export const FINAL_STATE_HEADING: string = 'Final state';
export const NO_CHECK_INS_LABEL: string = 'none';

export const STATUS_LABELS: ReadonlyMap<number, string> = new Map<number, string>([
  [HttpStatus.Conflict, 'Conflict'],
  [HttpStatus.Created, 'Created'],
  [HttpStatus.InternalServerError, 'Internal Server Error'],
  [HttpStatus.TooManyRequests, 'Too Many Requests'],
  [HttpStatus.Unauthorized, 'Unauthorized']
]);
