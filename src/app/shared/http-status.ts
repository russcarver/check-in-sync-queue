import { KNOWN_HTTP_STATUSES } from 'src/app/shared/http-status.constants';
import type { HttpStatus } from 'src/app/shared/http-status.enums';
import type { ParsedHttpStatus } from 'src/app/shared/http-status.models';

/**
 * Turn a raw HTTP status code into a known HttpStatus, or an explicitly unknown status that keeps the raw code.
 * @param {number} code The raw status code from the server.
 * @returns {ParsedHttpStatus} The parsed status.
 */
export function parseHttpStatus(code: number): ParsedHttpStatus {
  return isKnownHttpStatus(code) ? { isKnown: true, status: code } : { isKnown: false, status: code };
}

function isKnownHttpStatus(code: number): code is HttpStatus {
  return KNOWN_HTTP_STATUSES.has(code);
}
