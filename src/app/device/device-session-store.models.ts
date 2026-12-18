/**
 * The sign-in state the app keeps on the device.
 */
export interface DeviceSessionStore {
  /**
   * Check whether the user must sign in again before syncing.
   * @returns {Promise<boolean>} True when sign-in is required.
   */
  isSignInRequired(): Promise<boolean>;

  /**
   * Record that the user has signed in.
   * @returns {Promise<void>}
   */
  markSignedIn(): Promise<void>;

  /**
   * Record that the server asked the user to sign in again.
   * @returns {Promise<void>}
   */
  markSignInRequired(): Promise<void>;
}
