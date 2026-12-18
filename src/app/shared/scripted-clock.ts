import type { Clock } from 'src/app/shared/clock.models';

/**
 * A clock that stays at the time it is set to, used to replay sync runs at their scripted times.
 */
export class ScriptedClock implements Clock {
  private time: Date;

  public constructor(time: Date) {
    this.time = new Date(time);
  }

  /**
   * Get the current scripted time.
   * @returns {Date} A copy of the scripted time.
   */
  public now(): Date {
    return new Date(this.time);
  }

  /**
   * Move the clock to a new time.
   * @param {Date} time The new scripted time.
   * @returns {void}
   */
  public setTime(time: Date): void {
    this.time = new Date(time);
  }
}
