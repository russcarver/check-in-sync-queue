import type { CheckInQueue } from 'src/app/device/check-in-queue.models';
import type { CheckIn } from 'src/app/shared/check-in.models';

/**
 * Stands in for the service a screen calls to record a check-in. It only adds to the device queue; removing check-ins
 * is left to the background sync.
 */
export class CheckInRecorder {
  public constructor(private readonly queue: CheckInQueue) {}

  /**
   * Store a new check-in at the end of the device queue.
   * @param {CheckIn} checkIn The check-in the user recorded.
   * @returns {Promise<void>}
   */
  public async recordCheckIn(checkIn: CheckIn): Promise<void> {
    await this.queue.enqueue(checkIn);
  }
}
