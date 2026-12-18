import { BackgroundSyncWorker } from 'src/app/background-sync/background-sync-worker';
import { MockDeviceCheckInDatabase } from 'src/app/device/mock-device-check-in-database';
import { MockDeviceSessionStore } from 'src/app/device/mock-device-session-store';
import type { FinalState, ReplayResult, RunResult, ScriptedRun } from 'src/app/replay/replay.models';
import type { ServerExchange } from 'src/app/server/check-in-server.models';
import { MockCheckInServer } from 'src/app/server/mock-check-in-server';
import { HttpStatus } from 'src/app/shared/http-status.enums';
import { ScriptedClock } from 'src/app/shared/scripted-clock';
import { CheckInRecorder } from 'src/app/ui/check-in-recorder';

/**
 * Replay the scripted sync runs. The device database and session store carry over between runs; each run gets its own
 * mock server loaded with that run's responses.
 * @param {readonly ScriptedRun[]} runs The runs to replay, in order.
 * @returns {Promise<ReplayResult>} Each run's report and the final state.
 */
export async function replayScriptedRuns(runs: readonly ScriptedRun[]): Promise<ReplayResult> {
  const database: MockDeviceCheckInDatabase = new MockDeviceCheckInDatabase();
  const sessionStore: MockDeviceSessionStore = new MockDeviceSessionStore();
  const recorder: CheckInRecorder = new CheckInRecorder(database);
  const clock: ScriptedClock = new ScriptedClock(runs[0]?.startsAt ?? new Date());
  const runResults: RunResult[] = [];
  const createdCheckInIds: string[] = [];

  for (const run of runs) {
    for (const checkIn of run.checkInsAddedBefore) {
      await recorder.recordCheckIn(checkIn);
    }
    if (run.hasUserSignedInAgain) {
      await sessionStore.markSignedIn();
    }
    clock.setTime(run.startsAt);

    const server: MockCheckInServer = new MockCheckInServer(run.responses);
    const worker: BackgroundSyncWorker = new BackgroundSyncWorker(database, sessionStore, server, clock);
    runResults.push({ label: run.label, report: await worker.runSync() });
    createdCheckInIds.push(...server.getCreatedCheckInIds());
  }

  return { finalState: buildFinalState(runResults, createdCheckInIds), runs: runResults };
}

function buildFinalState(runResults: RunResult[], createdCheckInIds: string[]): FinalState {
  const exchanges: ServerExchange[] = runResults.flatMap((runResult: RunResult) => runResult.report.exchanges);
  return {
    alreadyOnServerCheckInIds: uniqueIds(
      exchanges.filter((exchange: ServerExchange) => exchange.status === HttpStatus.Conflict)
    ),
    createdCheckInIds,
    lateCheckInIds: uniqueIds(exchanges.filter((exchange: ServerExchange) => exchange.request.isLate)),
    totalRequests: exchanges.length
  };
}

function uniqueIds(exchanges: ServerExchange[]): string[] {
  return [...new Set(exchanges.map((exchange: ServerExchange) => exchange.request.checkInId))];
}
