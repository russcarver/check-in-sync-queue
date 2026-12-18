import { APP_TITLE } from 'src/app/app.constants';
import { runApp } from 'src/app/app';

describe('runApp', () => {
  it('writes the app title as the first line of output', () => {
    const lines: string[] = [];

    runApp((text: string): void => {
      lines.push(text);
    });

    expect(lines).toEqual([`${APP_TITLE}\n`]);
  });
});
