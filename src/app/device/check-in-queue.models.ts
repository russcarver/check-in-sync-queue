import type { CheckIn } from 'src/app/shared/check-in.models';

/**
 * The first-in, first-out queue of check-ins stored on the device and waiting to be sent.
 */
export interface CheckInQueue {
  dequeue(): Promise<CheckIn | undefined>;
  enqueue(checkIn: CheckIn): Promise<void>;
  peek(): Promise<CheckIn | undefined>;
  size(): Promise<number>;
  toArray(): Promise<CheckIn[]>;
}
