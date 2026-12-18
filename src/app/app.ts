import { APP_TITLE } from 'src/app/app.constants';
import { formatReplayReport } from 'src/app/replay/format-replay-report';
import { replayScriptedRuns } from 'src/app/replay/replay';
import { SCRIPTED_RUNS } from 'src/app/replay/replay.constants';

/**
 * Replay the test's scripted sync runs and build the program's output as lines of text, without trailing newlines.
 * @returns {Promise<string[]>} The lines to print, in order.
 */
export async function buildOutputLines(): Promise<string[]> {
  return [APP_TITLE, '', ...formatReplayReport(await replayScriptedRuns(SCRIPTED_RUNS))];
}
