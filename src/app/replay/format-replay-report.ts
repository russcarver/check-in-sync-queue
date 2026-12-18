import {
  EMPTY_QUEUE_LABEL,
  END_REASON_LABELS,
  FINAL_STATE_HEADING,
  NO_CHECK_INS_LABEL,
  STATUS_LABELS
} from 'src/app/replay/format-replay-report.constants';
import type { FinalState, ReplayResult, RunResult } from 'src/app/replay/replay.models';
import type { ServerExchange } from 'src/app/server/check-in-server.models';
import type { CheckIn } from 'src/app/shared/check-in.models';

/**
 * Turn a replay result into console lines: each run's requests, how it ended and the queue after it, then the final
 * state. Request numbers count across all runs.
 * @param {ReplayResult} result The replay result.
 * @returns {string[]} The lines to print, without trailing newlines.
 */
export function formatReplayReport(result: ReplayResult): string[] {
  const lines: string[] = [];
  let requestNumber: number = 0;

  for (const run of result.runs) {
    lines.push(...formatRun(run, requestNumber), '');
    requestNumber += run.report.exchanges.length;
  }
  lines.push(...formatFinalState(result.finalState));
  return lines;
}

function formatExchange(exchange: ServerExchange, requestNumber: number): string {
  const statusLabel: string = STATUS_LABELS.get(exchange.status) ?? '';
  const status: string = `${exchange.status} ${statusLabel}`.trim();
  return `    ${requestNumber}. ${exchange.request.checkInId} late=${exchange.request.isLate} -> ${status}`;
}

function formatFinalState(finalState: FinalState): string[] {
  return [
    FINAL_STATE_HEADING,
    `  Created by server: ${formatIds(finalState.createdCheckInIds, NO_CHECK_INS_LABEL)}`,
    `  Already on server: ${formatIds(finalState.alreadyOnServerCheckInIds, NO_CHECK_INS_LABEL)}`,
    `  Sent late: ${formatIds(finalState.lateCheckInIds, NO_CHECK_INS_LABEL)}`,
    `  Total requests: ${finalState.totalRequests}`
  ];
}

function formatIds(ids: string[], emptyLabel: string): string {
  return ids.length > 0 ? ids.join(', ') : emptyLabel;
}

function formatRun(run: RunResult, requestsBefore: number): string[] {
  const queueIds: string[] = run.report.queueAfterRun.map((checkIn: CheckIn) => checkIn.id);
  return [
    run.label,
    '  Requests:',
    ...run.report.exchanges.map((exchange: ServerExchange, index: number) =>
      formatExchange(exchange, requestsBefore + index + 1)
    ),
    `  Ended: ${END_REASON_LABELS[run.report.endReason]}`,
    `  Queue after run: ${formatIds(queueIds, EMPTY_QUEUE_LABEL)}`
  ];
}
