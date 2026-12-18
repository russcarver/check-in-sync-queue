import type { SyncAction, SyncEndReason } from 'src/app/background-sync/background-sync.enums';
import type { ServerExchange } from 'src/app/server/check-in-server.models';
import type { CheckIn } from 'src/app/shared/check-in.models';

/**
 * The sync rules' answer to one server response. A stop carries the reason the run ends.
 */
export interface SyncDecision {
  readonly action: SyncAction;
  readonly endReason?: SyncEndReason;
}

/**
 * What happened in one sync run.
 */
export interface SyncRunReport {
  readonly endReason: SyncEndReason;
  readonly exchanges: ServerExchange[];
  readonly queueAfterRun: CheckIn[];
}
