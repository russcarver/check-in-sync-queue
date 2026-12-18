import type { CheckInQueue } from 'src/app/device/check-in-queue.models';
import type { CheckIn } from 'src/app/shared/check-in.models';

/**
 * Stands in for the encrypted local database that holds the check-in queue on the device. Keeps the queue in memory.
 */
export class MockDeviceCheckInDatabase implements CheckInQueue {
  private readonly checkIns: CheckIn[] = [];

  /**
   * Remove and return the check-in at the head of the queue.
   * @returns {Promise<CheckIn | undefined>} The oldest check-in, or undefined when the queue is empty.
   */
  public async dequeue(): Promise<CheckIn | undefined> {
    return this.checkIns.shift();
  }

  /**
   * Add a check-in to the end of the queue.
   * @param {CheckIn} checkIn The check-in to store.
   * @returns {Promise<void>}
   */
  public async enqueue(checkIn: CheckIn): Promise<void> {
    this.checkIns.push(checkIn);
  }

  /**
   * Return the check-in at the head of the queue without removing it.
   * @returns {Promise<CheckIn | undefined>} The oldest check-in, or undefined when the queue is empty.
   */
  public async peek(): Promise<CheckIn | undefined> {
    return this.checkIns[0];
  }

  /**
   * Count the check-ins in the queue.
   * @returns {Promise<number>} The number of queued check-ins.
   */
  public async size(): Promise<number> {
    return this.checkIns.length;
  }

  /**
   * List the queue from head to tail.
   * @returns {Promise<CheckIn[]>} A copy of the queued check-ins, in order.
   */
  public async toArray(): Promise<CheckIn[]> {
    return [...this.checkIns];
  }
}
