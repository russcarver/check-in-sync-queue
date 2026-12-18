/**
 * A check-in recorded on the device.
 */
export interface CheckIn {
  readonly createdAt: Date;
  readonly id: string;
}

/**
 * The body of one request that sends a check-in to the server.
 */
export interface CheckInRequest {
  readonly checkInId: string;
  readonly createdAt: Date;
  // The check-in ID, so the server can tell a resend from a new check-in.
  readonly idempotencyKey: string;
  // The test's `late` flag, named with the `is` prefix the coding standards require.
  readonly isLate: boolean;
}
