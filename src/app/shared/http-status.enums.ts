/**
 * The HTTP status codes the sync rules act on.
 */
export enum HttpStatus {
  Conflict = 409,
  Created = 201,
  InternalServerError = 500,
  TooManyRequests = 429,
  Unauthorized = 401
}
