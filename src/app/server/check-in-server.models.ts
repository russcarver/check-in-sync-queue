import type { CheckInRequest } from 'src/app/shared/check-in.models';

/**
 * The remote API that receives check-ins. Rejects with a ServerUnreachableError when there is no connection.
 */
export interface CheckInServer {
  sendCheckIn(request: CheckInRequest): Promise<number>;
}

/**
 * One request the server answered, with the status it returned.
 */
export interface ServerExchange {
  readonly request: CheckInRequest;
  readonly status: number;
}
