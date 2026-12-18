import { SyncEndReason } from 'src/app/background-sync/background-sync.enums';
import { formatReplayReport } from 'src/app/replay/format-replay-report';
import type { ReplayResult } from 'src/app/replay/replay.models';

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
});
