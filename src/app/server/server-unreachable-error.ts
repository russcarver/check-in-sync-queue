/**
 * Thrown when a request cannot reach the server, for example because the device is offline.
 */
export class ServerUnreachableError extends Error {
  public constructor() {
    super('The check-in server could not be reached.');
    this.name = 'ServerUnreachableError';
  }
}
