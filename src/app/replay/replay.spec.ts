import { SyncEndReason } from 'src/app/background-sync/background-sync.enums';
import { replayScriptedRuns } from 'src/app/replay/replay';
import { SCRIPTED_RUNS } from 'src/app/replay/replay.constants';
import type { ReplayResult, RunResult } from 'src/app/replay/replay.models';
import type { ServerExchange } from 'src/app/server/check-in-server.models';
import type { CheckIn } from 'src/app/shared/check-in.models';
import { beforeAll, describe, expect, it } from 'vitest';

function describeExchanges(run: RunResult | undefined): string[] {
  return (run?.report.exchanges ?? []).map(
    (exchange: ServerExchange) =>
      `${exchange.request.checkInId}:${exchange.status}${exchange.request.isLate ? ':late' : ''}`
  );
}

function queueIds(run: RunResult | undefined): string[] {
  return (run?.report.queueAfterRun ?? []).map((checkIn: CheckIn) => checkIn.id);
}

describe('replayScriptedRuns', () => {
  let result: ReplayResult;

  beforeAll(async () => {
    result = await replayScriptedRuns(SCRIPTED_RUNS);
  });

  it('replays Run 1 until the 429', () => {
    expect(describeExchanges(result.runs[0])).toEqual(['C1:201', 'C2:500', 'C2:500', 'C2:201', 'C3:409', 'C4:429']);
    expect(queueIds(result.runs[0])).toEqual(['C4']);
    expect(result.runs[0]?.report.endReason).toBe(SyncEndReason.RateLimited);
  });

  it('replays Run 2 until the 401, with C4 not yet late', () => {
    expect(describeExchanges(result.runs[1])).toEqual(['C4:401']);
    expect(queueIds(result.runs[1])).toEqual(['C4', 'C5', 'C6']);
    expect(result.runs[1]?.report.endReason).toBe(SyncEndReason.SignInRequired);
  });

  it('replays Run 3, sending C4 late and stopping after the third 500 for C5', () => {
    expect(describeExchanges(result.runs[2])).toEqual(['C4:201:late', 'C5:500', 'C5:500', 'C5:500']);
    expect(queueIds(result.runs[2])).toEqual(['C5', 'C6']);
    expect(result.runs[2]?.report.endReason).toBe(SyncEndReason.RetriesExhausted);
  });

  it('reports the final state', () => {
    expect(result.finalState).toEqual({
      alreadyOnServerCheckInIds: ['C3'],
      createdCheckInIds: ['C1', 'C2', 'C4'],
      lateCheckInIds: ['C4'],
      totalRequests: 11
    });
  });
});
