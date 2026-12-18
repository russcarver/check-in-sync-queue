import type { SyncAction, SyncEndReason } from 'src/app/background-sync/background-sync.enums';

/**
 * The sync rules' answer to one server response. A stop carries the reason the run ends.
 */
export interface SyncDecision {
  readonly action: SyncAction;
  readonly endReason?: SyncEndReason;
}
