import type { CheckInRequest } from 'src/app/shared/check-in.models';

/**
 * The remote API that receives check-ins. Rejects with a ServerUnreachableError when there is no connection.
 */
export interface CheckInServer {
  /**
   * Send one check-in to the server.
   * @param {CheckInRequest} request The check-in request, with its ID as the idempotency key.
   * @returns {Promise<number>} The HTTP status the server returned. Rejects with a ServerUnreachableError when offline.
   */
  sendCheckIn(request: CheckInRequest): Promise<number>;
}

/**
 * One request the server answered, with the status it returned.
 */
export interface ServerExchange {
  readonly request: CheckInRequest;
  readonly status: number;
}
