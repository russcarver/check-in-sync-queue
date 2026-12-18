import { SyncAction, SyncEndReason } from 'src/app/background-sync/background-sync.enums';
import type { SyncDecision, SyncRunReport } from 'src/app/background-sync/background-sync.models';
import { decideSyncAction, isSentLate } from 'src/app/background-sync/sync-rules';
import type { CheckInQueue } from 'src/app/device/check-in-queue.models';
import type { DeviceSessionStore } from 'src/app/device/device-session-store.models';
import type { CheckInServer, ServerExchange } from 'src/app/server/check-in-server.models';
import { ServerUnreachableError } from 'src/app/server/server-unreachable-error';
import type { CheckIn, CheckInRequest } from 'src/app/shared/check-in.models';
import type { Clock } from 'src/app/shared/clock.models';
import { parseHttpStatus } from 'src/app/shared/http-status';

/**
 * Stands in for the background task (iOS BGTaskScheduler, Android WorkManager) that syncs the device queue with the
 * server outside the UI. It is the only code that removes check-ins from the queue. Requests are sent one at a time:
 * each response is handled before the next request is built.
 */
export class BackgroundSyncWorker {
  public constructor(
    private readonly queue: CheckInQueue,
    private readonly sessionStore: DeviceSessionStore,
    private readonly server: CheckInServer,
    private readonly clock: Clock
  ) {}

  /**
   * Perform one sync run: send queued check-ins oldest first until the queue is empty or the run stops.
   * @returns {Promise<SyncRunReport>} The requests the server answered, why the run ended and the queue afterwards.
   */
  public async runSync(): Promise<SyncRunReport> {
    const exchanges: ServerExchange[] = [];
    if (await this.sessionStore.isSignInRequired()) {
      return this.buildReport(SyncEndReason.SkippedSignInRequired, exchanges);
    }

    let checkIn: CheckIn | undefined = await this.queue.peek();
    while (checkIn !== undefined) {
      const endReason: SyncEndReason | undefined = await this.syncCheckIn(checkIn, exchanges);
      if (endReason !== undefined) {
        return this.buildReport(endReason, exchanges);
      }
      checkIn = await this.queue.peek();
    }
    return this.buildReport(SyncEndReason.QueueEmpty, exchanges);
  }

  private async applyDecision(decision: SyncDecision): Promise<void> {
    if (decision.action === SyncAction.RemoveAndContinue) {
      await this.queue.dequeue();
    } else if (decision.action === SyncAction.StopAndRequireSignIn) {
      await this.sessionStore.markSignInRequired();
    }
  }

  private async buildReport(endReason: SyncEndReason, exchanges: ServerExchange[]): Promise<SyncRunReport> {
    return { endReason, exchanges, queueAfterRun: await this.queue.toArray() };
  }

  private buildRequest(checkIn: CheckIn): CheckInRequest {
    return {
      checkInId: checkIn.id,
      createdAt: checkIn.createdAt,
      idempotencyKey: checkIn.id,
      isLate: isSentLate(checkIn.createdAt, this.clock.now())
    };
  }

  private async send(request: CheckInRequest): Promise<number | undefined> {
    try {
      return await this.server.sendCheckIn(request);
    } catch (error: unknown) {
      if (error instanceof ServerUnreachableError) {
        return undefined;
      }
      throw error;
    }
  }

  /**
   * Send one check-in, retrying while the rules allow, and apply the final decision.
   * Returns the reason the run must stop, or undefined to continue with the next check-in.
   */
  private async syncCheckIn(checkIn: CheckIn, exchanges: ServerExchange[]): Promise<SyncEndReason | undefined> {
    for (let attemptNumber: number = 1; ; attemptNumber++) {
      const request: CheckInRequest = this.buildRequest(checkIn);
      const status: number | undefined = await this.send(request);
      if (status === undefined) {
        return SyncEndReason.ServerUnreachable;
      }
      exchanges.push({ request, status });

      const decision: SyncDecision = decideSyncAction(parseHttpStatus(status), attemptNumber);
      await this.applyDecision(decision);
      if (decision.action !== SyncAction.Retry) {
        return decision.endReason;
      }
    }
  }
}
