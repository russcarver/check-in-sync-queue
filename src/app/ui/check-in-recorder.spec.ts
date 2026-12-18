import { MockDeviceCheckInDatabase } from 'src/app/device/mock-device-check-in-database';
import type { CheckIn } from 'src/app/shared/check-in.models';
import { CheckInRecorder } from 'src/app/ui/check-in-recorder';
import { describe, expect, it } from 'vitest';

describe('CheckInRecorder', () => {
  it('adds check-ins to the end of the device queue', async () => {
    const database: MockDeviceCheckInDatabase = new MockDeviceCheckInDatabase();
    const recorder: CheckInRecorder = new CheckInRecorder(database);
    const checkInOne: CheckIn = { createdAt: new Date('2026-12-14T09:00:00Z'), id: 'C1' };
    const checkInTwo: CheckIn = { createdAt: new Date('2026-12-14T09:20:00Z'), id: 'C2' };

    await recorder.recordCheckIn(checkInOne);
    await recorder.recordCheckIn(checkInTwo);

    expect(await database.toArray()).toEqual([checkInOne, checkInTwo]);
  });
});
