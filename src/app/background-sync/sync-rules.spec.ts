import { SyncAction, SyncEndReason } from 'src/app/background-sync/background-sync.enums';
import type { SyncDecision } from 'src/app/background-sync/background-sync.models';
import { decideSyncAction, isSentLate } from 'src/app/background-sync/sync-rules';
import { parseHttpStatus } from 'src/app/shared/http-status';
import { describe, expect, it } from 'vitest';

describe('decideSyncAction', () => {
  it.each<[number, number, SyncDecision]>([
    [201, 1, { action: SyncAction.RemoveAndContinue }],
    [409, 1, { action: SyncAction.RemoveAndContinue }],
    [500, 1, { action: SyncAction.Retry }],
    [500, 2, { action: SyncAction.Retry }],
    [500, 3, { action: SyncAction.Stop, endReason: SyncEndReason.RetriesExhausted }],
    [429, 1, { action: SyncAction.Stop, endReason: SyncEndReason.RateLimited }],
    [401, 1, { action: SyncAction.StopAndRequireSignIn, endReason: SyncEndReason.SignInRequired }],
    [418, 1, { action: SyncAction.Stop, endReason: SyncEndReason.UnexpectedStatus }]
  ])(
    'maps status %i on attempt %i to the expected decision',
    (status: number, attempt: number, expected: SyncDecision) => {
      expect(decideSyncAction(parseHttpStatus(status), attempt)).toEqual(expected);
    }
  );
});

describe('isSentLate', () => {
  const createdAt: Date = new Date('2026-12-14T11:30:00Z');

  it.each<[string, boolean]>([
    ['2026-12-17T10:00:00Z', false],
    ['2026-12-17T11:30:00Z', false],
    ['2026-12-17T11:30:00.001Z', true],
    ['2026-12-17T12:00:00Z', true]
  ])('sent at %s is late: %s', (sentAt: string, isLate: boolean) => {
    expect(isSentLate(createdAt, new Date(sentAt))).toBe(isLate);
  });
});
