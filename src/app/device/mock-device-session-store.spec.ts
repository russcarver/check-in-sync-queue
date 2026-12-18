import { MockDeviceSessionStore } from 'src/app/device/mock-device-session-store';
import { describe, expect, it } from 'vitest';

describe('MockDeviceSessionStore', () => {
  it('starts signed in', async () => {
    expect(await new MockDeviceSessionStore().isSignInRequired()).toBe(false);
  });

  it('requires sign-in after markSignInRequired and clears it after markSignedIn', async () => {
    const store: MockDeviceSessionStore = new MockDeviceSessionStore();
    await store.markSignInRequired();
    expect(await store.isSignInRequired()).toBe(true);
    await store.markSignedIn();
    expect(await store.isSignInRequired()).toBe(false);
  });
});
