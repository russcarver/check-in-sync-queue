import type { CheckIn } from 'src/app/shared/check-in.models';

/**
 * The first-in, first-out queue of check-ins stored on the device and waiting to be sent.
 */
export interface CheckInQueue {
  /**
   * Remove and return the check-in at the head of the queue.
   * @returns {Promise<CheckIn | undefined>} The oldest check-in, or undefined when the queue is empty.
   */
  dequeue(): Promise<CheckIn | undefined>;

  /**
   * Add a check-in to the end of the queue.
   * @param {CheckIn} checkIn The check-in to store.
   * @returns {Promise<void>}
   */
  enqueue(checkIn: CheckIn): Promise<void>;

  /**
   * Return the check-in at the head of the queue without removing it.
   * @returns {Promise<CheckIn | undefined>} The oldest check-in, or undefined when the queue is empty.
   */
  peek(): Promise<CheckIn | undefined>;

  /**
   * Count the check-ins in the queue.
   * @returns {Promise<number>} The number of queued check-ins.
   */
  size(): Promise<number>;

  /**
   * List the queue from head to tail.
   * @returns {Promise<CheckIn[]>} A copy of the queued check-ins, in order.
   */
  toArray(): Promise<CheckIn[]>;
}
