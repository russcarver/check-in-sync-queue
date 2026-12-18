import { BackgroundSyncWorker } from 'src/app/background-sync/background-sync-worker';
import { SyncEndReason } from 'src/app/background-sync/background-sync.enums';
import type { SyncRunReport } from 'src/app/background-sync/background-sync.models';
import { MockDeviceCheckInDatabase } from 'src/app/device/mock-device-check-in-database';
import { MockDeviceSessionStore } from 'src/app/device/mock-device-session-store';
import type { CheckInServer, ServerExchange } from 'src/app/server/check-in-server.models';
import { MockCheckInServer } from 'src/app/server/mock-check-in-server';
import type { CheckIn, CheckInRequest } from 'src/app/shared/check-in.models';
import { ScriptedClock } from 'src/app/shared/scripted-clock';
import { describe, expect, it, vi } from 'vitest';

const C1: CheckIn = { createdAt: new Date('2026-12-14T09:00:00Z'), id: 'C1' };
const C2: CheckIn = { createdAt: new Date('2026-12-14T09:20:00Z'), id: 'C2' };
const C3: CheckIn = { createdAt: new Date('2026-12-14T10:05:00Z'), id: 'C3' };
const C4: CheckIn = { createdAt: new Date('2026-12-14T11:30:00Z'), id: 'C4' };
const C5: CheckIn = { createdAt: new Date('2026-12-17T09:10:00Z'), id: 'C5' };
const MONDAY_NOON: Date = new Date('2026-12-14T12:00:00Z');
const THURSDAY_NOON: Date = new Date('2026-12-17T12:00:00Z');

interface Harness {
  database: MockDeviceCheckInDatabase;
  sessionStore: MockDeviceSessionStore;
  worker: BackgroundSyncWorker;
}

async function buildHarness(server: CheckInServer, checkIns: CheckIn[], now: Date = MONDAY_NOON): Promise<Harness> {
  const database: MockDeviceCheckInDatabase = new MockDeviceCheckInDatabase();
  for (const checkIn of checkIns) {
    await database.enqueue(checkIn);
  }
  const sessionStore: MockDeviceSessionStore = new MockDeviceSessionStore();
  const worker: BackgroundSyncWorker = new BackgroundSyncWorker(database, sessionStore, server, new ScriptedClock(now));
  return { database, sessionStore, worker };
}

function sentIds(report: SyncRunReport): string[] {
  return report.exchanges.map((exchange: ServerExchange) => `${exchange.request.checkInId}:${exchange.status}`);
}

describe('BackgroundSyncWorker', () => {
  it('sends nothing when the queue is empty', async () => {
    const harness: Harness = await buildHarness(new MockCheckInServer([201]), []);
    const report: SyncRunReport = await harness.worker.runSync();
    expect(report.exchanges).toEqual([]);
    expect(report.endReason).toBe(SyncEndReason.QueueEmpty);
  });

  it('sends check-ins oldest first and removes them on 201', async () => {
    const harness: Harness = await buildHarness(new MockCheckInServer([201, 201]), [C1, C2]);
    const report: SyncRunReport = await harness.worker.runSync();
    expect(sentIds(report)).toEqual(['C1:201', 'C2:201']);
    expect(report.queueAfterRun).toEqual([]);
    expect(report.endReason).toBe(SyncEndReason.QueueEmpty);
  });

  it('removes a check-in on 409 and continues', async () => {
    const harness: Harness = await buildHarness(new MockCheckInServer([409, 201]), [C1, C2]);
    const report: SyncRunReport = await harness.worker.runSync();
    expect(sentIds(report)).toEqual(['C1:409', 'C2:201']);
    expect(await harness.database.toArray()).toEqual([]);
  });

  it('retries the same check-in after a 500 and succeeds on the third attempt', async () => {
    const harness: Harness = await buildHarness(new MockCheckInServer([500, 500, 201]), [C1]);
    const report: SyncRunReport = await harness.worker.runSync();
    expect(sentIds(report)).toEqual(['C1:500', 'C1:500', 'C1:201']);
    expect(report.queueAfterRun).toEqual([]);
  });

  it('stops after the third 500, keeps the check-in at the head and keeps earlier removals', async () => {
    const harness: Harness = await buildHarness(new MockCheckInServer([201, 500, 500, 500, 201]), [C1, C2, C3]);
    const report: SyncRunReport = await harness.worker.runSync();
    expect(sentIds(report)).toEqual(['C1:201', 'C2:500', 'C2:500', 'C2:500']);
    expect(report.queueAfterRun).toEqual([C2, C3]);
    expect(report.endReason).toBe(SyncEndReason.RetriesExhausted);
  });

  it('starts the attempt count over for each check-in in a run', async () => {
    const harness: Harness = await buildHarness(new MockCheckInServer([500, 500, 201, 500, 500, 201]), [C1, C2]);
    const report: SyncRunReport = await harness.worker.runSync();
    expect(sentIds(report)).toEqual(['C1:500', 'C1:500', 'C1:201', 'C2:500', 'C2:500', 'C2:201']);
    expect(report.queueAfterRun).toEqual([]);
  });

  it('stops on 429 and keeps the check-in', async () => {
    const harness: Harness = await buildHarness(new MockCheckInServer([429, 201]), [C1, C2]);
    const report: SyncRunReport = await harness.worker.runSync();
    expect(sentIds(report)).toEqual(['C1:429']);
    expect(report.queueAfterRun).toEqual([C1, C2]);
    expect(report.endReason).toBe(SyncEndReason.RateLimited);
  });

  it('stops on 401, keeps the check-in and marks the app as needing sign-in', async () => {
    const harness: Harness = await buildHarness(new MockCheckInServer([401, 201]), [C1]);
    const report: SyncRunReport = await harness.worker.runSync();
    expect(sentIds(report)).toEqual(['C1:401']);
    expect(report.queueAfterRun).toEqual([C1]);
    expect(await harness.sessionStore.isSignInRequired()).toBe(true);
    expect(report.endReason).toBe(SyncEndReason.SignInRequired);
  });

  it('stops on an unexpected status, keeps the check-in and leaves later responses unused', async () => {
    const server: MockCheckInServer = new MockCheckInServer([418, 201]);
    const harness: Harness = await buildHarness(server, [C1, C2]);
    const report: SyncRunReport = await harness.worker.runSync();
    expect(sentIds(report)).toEqual(['C1:418']);
    expect(report.queueAfterRun).toEqual([C1, C2]);
    expect(report.endReason).toBe(SyncEndReason.UnexpectedStatus);
    expect(server.getExchanges()).toHaveLength(1);
  });

  it('skips the run while sign-in is required', async () => {
    const harness: Harness = await buildHarness(new MockCheckInServer([201]), [C1]);
    await harness.sessionStore.markSignInRequired();
    const report: SyncRunReport = await harness.worker.runSync();
    expect(report.exchanges).toEqual([]);
    expect(report.queueAfterRun).toEqual([C1]);
    expect(report.endReason).toBe(SyncEndReason.SkippedSignInRequired);
  });

  it('stops and keeps the check-in when the responses run out mid-retry', async () => {
    const harness: Harness = await buildHarness(new MockCheckInServer([500]), [C1]);
    const report: SyncRunReport = await harness.worker.runSync();
    expect(sentIds(report)).toEqual(['C1:500']);
    expect(report.queueAfterRun).toEqual([C1]);
    expect(report.endReason).toBe(SyncEndReason.ServerUnreachable);
  });

  it('sends the check-in ID as the idempotency key and flags check-ins over 72 hours old as late', async () => {
    const harness: Harness = await buildHarness(new MockCheckInServer([201, 201]), [C4, C5], THURSDAY_NOON);
    const report: SyncRunReport = await harness.worker.runSync();
    expect(report.exchanges.map((exchange: ServerExchange) => exchange.request)).toEqual([
      { checkInId: 'C4', createdAt: C4.createdAt, idempotencyKey: 'C4', isLate: true },
      { checkInId: 'C5', createdAt: C5.createdAt, idempotencyKey: 'C5', isLate: false }
    ]);
  });

  it('sends one request at a time and applies each response before the next request', async () => {
    const pendingResponses: ((status: number) => void)[] = [];
    let inFlightCount: number = 0;
    let maxInFlightCount: number = 0;
    const headsAtSend: (string | undefined)[] = [];
    const database: MockDeviceCheckInDatabase = new MockDeviceCheckInDatabase();
    const server: CheckInServer = {
      sendCheckIn: async (request: CheckInRequest): Promise<number> => {
        headsAtSend.push((await database.peek())?.id);
        expect(request.checkInId).toBe(headsAtSend[headsAtSend.length - 1]);
        inFlightCount++;
        maxInFlightCount = Math.max(maxInFlightCount, inFlightCount);
        const status: number = await new Promise<number>((resolve: (status: number) => void) => {
          pendingResponses.push(resolve);
        });
        inFlightCount--;
        return status;
      }
    };
    await database.enqueue(C1);
    await database.enqueue(C2);
    const worker: BackgroundSyncWorker = new BackgroundSyncWorker(
      database,
      new MockDeviceSessionStore(),
      server,
      new ScriptedClock(MONDAY_NOON)
    );

    const run: Promise<SyncRunReport> = worker.runSync();
    await vi.waitFor(() => expect(pendingResponses).toHaveLength(1));
    // Give the worker a macrotask turn to prove it does not send a second request while the first is pending.
    await new Promise<void>((resolve: () => void) => setTimeout(resolve, 0));
    expect(pendingResponses).toHaveLength(1);

    pendingResponses[0]?.(201);
    await vi.waitFor(() => expect(pendingResponses).toHaveLength(2));
    expect(headsAtSend).toEqual(['C1', 'C2']);

    pendingResponses[1]?.(201);
    await run;
    expect(maxInFlightCount).toBe(1);
  });

  it('lets errors other than an unreachable server propagate', async () => {
    const server: CheckInServer = {
      sendCheckIn: async (): Promise<number> => {
        throw new Error('bug');
      }
    };
    const harness: Harness = await buildHarness(server, [C1]);
    await expect(harness.worker.runSync()).rejects.toThrow('bug');
  });
});
