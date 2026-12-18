import type { CheckInServer, ServerExchange } from 'src/app/server/check-in-server.models';
import { ServerUnreachableError } from 'src/app/server/server-unreachable-error';
import type { CheckInRequest } from 'src/app/shared/check-in.models';
import { HttpStatus } from 'src/app/shared/http-status.enums';

/**
 * Stands in for the remote check-in API. Answers each request with the next scripted response, and behaves as
 * unreachable once the script runs out.
 */
export class MockCheckInServer implements CheckInServer {
  private readonly createdCheckInIds: string[] = [];
  private readonly exchanges: ServerExchange[] = [];
  private nextResponseIndex: number = 0;
  private readonly scriptedResponses: readonly number[];

  public constructor(scriptedResponses: readonly number[]) {
    this.scriptedResponses = [...scriptedResponses];
  }

  /**
   * List the IDs of the check-ins this server answered with 201 Created.
   * @returns {string[]} The created check-in IDs, in the order they were created.
   */
  public getCreatedCheckInIds(): string[] {
    return [...this.createdCheckInIds];
  }

  /**
   * List every request this server answered.
   * @returns {ServerExchange[]} Each answered request with its status, in order.
   */
  public getExchanges(): ServerExchange[] {
    return [...this.exchanges];
  }

  /**
   * Answer a request with the next scripted response.
   * @param {CheckInRequest} request The check-in request.
   * @returns {Promise<number>} The scripted HTTP status.
   */
  public async sendCheckIn(request: CheckInRequest): Promise<number> {
    const status: number | undefined = this.scriptedResponses[this.nextResponseIndex];
    if (status === undefined) {
      throw new ServerUnreachableError();
    }

    this.nextResponseIndex++;
    this.exchanges.push({ request, status });
    if (status === HttpStatus.Created) {
      this.createdCheckInIds.push(request.checkInId);
    }
    return status;
  }
}
