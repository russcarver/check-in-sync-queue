/**
 * The sign-in state the app keeps on the device.
 */
export interface DeviceSessionStore {
  isSignInRequired(): Promise<boolean>;
  markSignedIn(): Promise<void>;
  markSignInRequired(): Promise<void>;
}
