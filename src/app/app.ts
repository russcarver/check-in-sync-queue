import { APP_TITLE } from 'src/app/app.constants';
import type { OutputWriter } from 'src/app/app.models';

/**
 * Run the program and send its output to the given writer.
 * @param {OutputWriter} write Receives each line of output.
 * @returns {void}
 */
export function runApp(write: OutputWriter): void {
  write(`${APP_TITLE}\n`);
}
