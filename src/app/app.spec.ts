import { APP_TITLE } from 'src/app/app.constants';
import { buildOutputLines } from 'src/app/app';
import { beforeAll, describe, expect, it } from 'vitest';

describe('buildOutputLines', () => {
  let lines: string[];

  beforeAll(async () => {
    lines = await buildOutputLines();
  });

  it('starts with the app title', () => {
    expect(lines[0]).toBe(APP_TITLE);
  });

  it('numbers requests across runs and shows the queue after the last run', () => {
    expect(lines).toContain('    7. C4 late=false -> 401 Unauthorized');
    expect(lines).toContain('    8. C4 late=true -> 201 Created');
    expect(lines).toContain('  Queue after run: C5, C6');
  });

  it('ends with the total number of requests', () => {
    expect(lines[lines.length - 1]).toBe('  Total requests: 11');
  });
});
