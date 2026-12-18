import type { DeviceSessionStore } from 'src/app/device/device-session-store.models';

/**
 * Stands in for the secure storage that keeps the app's sign-in state on the device. Keeps the state in memory and
 * starts signed in.
 */
export class MockDeviceSessionStore implements DeviceSessionStore {
  private isSignInNeeded: boolean = false;

  /**
   * Check whether the user must sign in again before syncing.
   * @returns {Promise<boolean>} True when sign-in is required.
   */
  public async isSignInRequired(): Promise<boolean> {
    return this.isSignInNeeded;
  }

  /**
   * Record that the user has signed in.
   * @returns {Promise<void>}
   */
  public async markSignedIn(): Promise<void> {
    this.isSignInNeeded = false;
  }

  /**
   * Record that the server asked the user to sign in again.
   * @returns {Promise<void>}
   */
  public async markSignInRequired(): Promise<void> {
    this.isSignInNeeded = true;
  }
}
