import { MockDeviceCheckInDatabase } from 'src/app/device/mock-device-check-in-database';
import type { CheckIn } from 'src/app/shared/check-in.models';
import { beforeEach, describe, expect, it } from 'vitest';

describe('MockDeviceCheckInDatabase', () => {
  const checkInOne: CheckIn = { createdAt: new Date('2026-12-14T09:00:00Z'), id: 'C1' };
  const checkInTwo: CheckIn = { createdAt: new Date('2026-12-14T09:20:00Z'), id: 'C2' };
  const checkInThree: CheckIn = { createdAt: new Date('2026-12-14T10:05:00Z'), id: 'C3' };
  let database: MockDeviceCheckInDatabase;

  beforeEach(async () => {
    database = new MockDeviceCheckInDatabase();
    await database.enqueue(checkInOne);
    await database.enqueue(checkInTwo);
    await database.enqueue(checkInThree);
  });

  it('peeks at the head without removing it', async () => {
    expect(await database.peek()).toEqual(checkInOne);
    expect(await database.size()).toBe(3);
  });

  it('dequeues in first-in, first-out order', async () => {
    expect(await database.dequeue()).toEqual(checkInOne);
    expect(await database.dequeue()).toEqual(checkInTwo);
    expect(await database.size()).toBe(1);
  });

  it('lists the queue in order as a copy', async () => {
    const items: CheckIn[] = await database.toArray();
    items.pop();
    expect(await database.toArray()).toEqual([checkInOne, checkInTwo, checkInThree]);
  });

  it('returns undefined from peek and dequeue when empty', async () => {
    const emptyDatabase: MockDeviceCheckInDatabase = new MockDeviceCheckInDatabase();
    expect(await emptyDatabase.peek()).toBeUndefined();
    expect(await emptyDatabase.dequeue()).toBeUndefined();
  });
});
