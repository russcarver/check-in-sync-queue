import type { SyncRunReport } from 'src/app/background-sync/background-sync.models';
import type { CheckIn } from 'src/app/shared/check-in.models';

/**
 * One scripted sync run from the test, and what happens on the device before it starts.
 */
export interface ScriptedRun {
  readonly checkInsAddedBefore: readonly CheckIn[];
  readonly hasUserSignedInAgain: boolean;
  readonly label: string;
  readonly responses: readonly number[];
  readonly startsAt: Date;
}

/**
 * The report of one replayed run.
 */
export interface RunResult {
  readonly label: string;
  readonly report: SyncRunReport;
}

/**
 * The state after all runs.
 */
export interface FinalState {
  readonly alreadyOnServerCheckInIds: string[];
  readonly createdCheckInIds: string[];
  readonly lateCheckInIds: string[];
  readonly totalRequests: number;
}

/**
 * The outcome of replaying every scripted run.
 */
export interface ReplayResult {
  readonly finalState: FinalState;
  readonly runs: RunResult[];
}
