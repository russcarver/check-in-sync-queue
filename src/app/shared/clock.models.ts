/**
 * The source of the current time.
 */
export interface Clock {
  /**
   * Get the current time.
   * @returns {Date} The current time.
   */
  now(): Date;
}
