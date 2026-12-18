import type { ScriptedRun } from 'src/app/replay/replay.models';
import type { CheckIn } from 'src/app/shared/check-in.models';

// Times are UTC in the week of Monday 2026-12-14 (README, Assumptions).
export const CHECK_INS: readonly CheckIn[] = [
  { createdAt: new Date('2026-12-14T09:00:00Z'), id: 'C1' },
  { createdAt: new Date('2026-12-14T09:20:00Z'), id: 'C2' },
  { createdAt: new Date('2026-12-14T10:05:00Z'), id: 'C3' },
  { createdAt: new Date('2026-12-14T11:30:00Z'), id: 'C4' },
  { createdAt: new Date('2026-12-17T09:10:00Z'), id: 'C5' },
  { createdAt: new Date('2026-12-17T09:40:00Z'), id: 'C6' }
];

export const SCRIPTED_RUNS: readonly ScriptedRun[] = [
  {
    checkInsAddedBefore: CHECK_INS.slice(0, 4),
    hasUserSignedInAgain: false,
    label: 'Run 1 - Mon 12:00',
    responses: [201, 500, 500, 201, 409, 429],
    startsAt: new Date('2026-12-14T12:00:00Z')
  },
  {
    checkInsAddedBefore: CHECK_INS.slice(4),
    hasUserSignedInAgain: false,
    label: 'Run 2 - Thu 10:00 (C5, C6 added offline)',
    responses: [401],
    startsAt: new Date('2026-12-17T10:00:00Z')
  },
  {
    checkInsAddedBefore: [],
    hasUserSignedInAgain: true,
    label: 'Run 3 - Thu 12:00 (user signed in again)',
    responses: [201, 500, 500, 500],
    startsAt: new Date('2026-12-17T12:00:00Z')
  }
];
