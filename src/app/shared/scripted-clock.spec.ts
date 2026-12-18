import { ScriptedClock } from 'src/app/shared/scripted-clock';
import { describe, expect, it } from 'vitest';

describe('ScriptedClock', () => {
  const monday: Date = new Date('2026-12-14T12:00:00Z');
  const thursday: Date = new Date('2026-12-17T10:00:00Z');

  it('returns the time it was set to', () => {
    expect(new ScriptedClock(monday).now()).toEqual(monday);
  });

  it('returns the new time after setTime', () => {
    const clock: ScriptedClock = new ScriptedClock(monday);
    clock.setTime(thursday);
    expect(clock.now()).toEqual(thursday);
  });

  it('is not changed by mutating a returned date', () => {
    const clock: ScriptedClock = new ScriptedClock(monday);
    clock.now().setUTCFullYear(2000);
    expect(clock.now()).toEqual(monday);
  });
});
