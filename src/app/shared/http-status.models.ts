import type { HttpStatus } from 'src/app/shared/http-status.enums';

/**
 * A status code the sync rules know how to handle.
 */
export interface KnownHttpStatus {
  readonly isKnown: true;
  readonly status: HttpStatus;
}

/**
 * Any other status code, kept as the raw number so it can still be reported.
 */
export interface UnknownHttpStatus {
  readonly isKnown: false;
  readonly status: number;
}

/**
 * A raw HTTP status code after parsing: either one of the known statuses or an explicitly unknown one.
 */
export type ParsedHttpStatus = KnownHttpStatus | UnknownHttpStatus;
