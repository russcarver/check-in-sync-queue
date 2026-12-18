import { APP_TITLE } from 'src/app/app.constants';

/**
 * Build the program's output as lines of text, without trailing newlines.
 * @returns {string[]} The lines to print, in order.
 */
export function buildOutputLines(): string[] {
  return [APP_TITLE];
}
