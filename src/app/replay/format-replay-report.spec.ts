import { SyncEndReason } from 'src/app/background-sync/background-sync.enums';
import { MAX_ATTEMPTS_PER_RUN } from 'src/app/background-sync/sync-rules.constants';
import { formatReplayReport } from 'src/app/replay/format-replay-report';
import type { ReplayResult } from 'src/app/replay/replay.models';
import { describe, expect, it, vi } from 'vitest';

// Use a limit other than 3, so the test proves the label is built from the constant rather than hard-coded.
vi.mock('src/app/background-sync/sync-rules.constants', async (importOriginal: () => Promise<any>) => ({
  ...(await importOriginal()),
  MAX_ATTEMPTS_PER_RUN: 5
}));

describe('formatReplayReport', () => {
  it('prints each run and the final state', () => {
    const createdAt: Date = new Date('2026-12-14T09:00:00Z');
    const result: ReplayResult = {
      finalState: { alreadyOnServerCheckInIds: [], createdCheckInIds: ['C1'], lateCheckInIds: [], totalRequests: 1 },
      runs: [
        {
          label: 'Run 1 - Mon 12:00',
          report: {
            endReason: SyncEndReason.QueueEmpty,
            exchanges: [{ request: { checkInId: 'C1', createdAt, idempotencyKey: 'C1', isLate: false }, status: 201 }],
            queueAfterRun: []
          }
        }
      ]
    };

    expect(formatReplayReport(result)).toEqual([
      'Run 1 - Mon 12:00',
      '  Requests:',
      '    1. C1 late=false -> 201 Created',
      '  Ended: queue empty',
      '  Queue after run: (empty)',
      '',
      'Final state',
      '  Created by server: C1',
      '  Already on server: none',
      '  Sent late: none',
      '  Total requests: 1'
    ]);
  });

  it('builds the retries-exhausted line from MAX_ATTEMPTS_PER_RUN', () => {
    const result: ReplayResult = {
      finalState: { alreadyOnServerCheckInIds: [], createdCheckInIds: [], lateCheckInIds: [], totalRequests: 0 },
      runs: [{ label: 'Run', report: { endReason: SyncEndReason.RetriesExhausted, exchanges: [], queueAfterRun: [] } }]
    };

    expect(MAX_ATTEMPTS_PER_RUN).toBe(5);
    expect(formatReplayReport(result)).toContain(
      `  Ended: ${MAX_ATTEMPTS_PER_RUN} attempts failed with 500, check-in kept`
    );
  });
});
