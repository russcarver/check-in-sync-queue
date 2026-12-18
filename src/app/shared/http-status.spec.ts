import { parseHttpStatus } from 'src/app/shared/http-status';
import { HttpStatus } from 'src/app/shared/http-status.enums';
import type { ParsedHttpStatus } from 'src/app/shared/http-status.models';
import { describe, expect, it } from 'vitest';

describe('parseHttpStatus', () => {
  it.each<[number, HttpStatus]>([
    [201, HttpStatus.Created],
    [401, HttpStatus.Unauthorized],
    [409, HttpStatus.Conflict],
    [429, HttpStatus.TooManyRequests],
    [500, HttpStatus.InternalServerError]
  ])('parses %i as a known status', (code: number, status: HttpStatus) => {
    expect(parseHttpStatus(code)).toEqual<ParsedHttpStatus>({ isKnown: true, status });
  });

  it.each<number>([200, 400, 404, 418, 502, 503])(
    'parses %i as an unknown status that keeps its code',
    (code: number) => {
      expect(parseHttpStatus(code)).toEqual<ParsedHttpStatus>({ isKnown: false, status: code });
    }
  );
});
