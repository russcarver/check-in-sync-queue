# Check-In Sync Queue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the offline check-in queue and its background sync rules, replay the test's three scripted runs
against a mock server, and print each run and the final state to the console.

**Architecture:** Three concerns, each behind an interface with a mock named for what it stands in for: the server
(`MockCheckInServer`), device storage (`MockDeviceCheckInDatabase`, a FIFO queue, and `MockDeviceSessionStore`), and
the background sync process (`BackgroundSyncWorker`, the only code that dequeues). The rules live in one pure function.
The UI side (`CheckInRecorder`) only enqueues.

**Tech Stack:** TypeScript 6 (strict), Vitest 5, esbuild, Node 26.

**Spec:** `docs/superpowers/specs/2026-12-18-check-in-sync-queue-design.md`

## Global Constraints

- Follow `.claude/rules/` exactly: interfaces in `*.models.ts`, enums in `*.enums.ts`, constants in `*.constants.ts`;
  no `null`, `any`, type assertions or non-null assertions; explicit types everywhere; boolean names start with `is`
  or `has`; alphabetized keys, members, enum values and named imports; JSDoc with `@param`/`@returns` on public
  functions and methods; explicit access modifiers; `import type` for type-only imports; no magic numbers.
- Import with the `src/*` shortcut (`import { X } from 'src/app/...'`).
- Times are UTC in the week of Monday 2026-12-14 (Thursday is 2026-12-17).
- Server and storage interfaces are async (return promises).
- Requests are strictly sequential: await each response and apply its decision before building the next request.
- Run `npm run test` after each task; run `npm run build` in Tasks 6 and 7. Node 26.13.1 is required.

## Review Focus

1. Responses run out mid-retry (500, then no response): the run stops, the check-in stays at the head, and only the
   answered request is counted. Test in Task 4.
2. A check-in that is kept must stay at the head, not move to the back. Test in Task 4 (500 ×3 with two queued).
3. Exactly 72 hours old is not late; 72 hours and 1 ms is. Test in Task 1.
4. Sync attempted while sign-in is required sends nothing and leaves the queue as it is. Test in Task 4.
5. The worker throws something other than `ServerUnreachableError` (a bug in a server implementation): it must
   propagate, not be silently treated as offline. Test in Task 4.

---

### Task 1: Shared models, clock and sync rules

**Files:**
- Create: `src/app/shared/check-in.models.ts`, `src/app/shared/http-status.enums.ts`, `src/app/shared/clock.models.ts`,
  `src/app/shared/scripted-clock.ts`, `src/app/shared/scripted-clock.spec.ts`
- Create: `src/app/background-sync/background-sync.enums.ts`, `src/app/background-sync/background-sync.models.ts`
  (decision part only), `src/app/background-sync/sync-rules.constants.ts`, `src/app/background-sync/sync-rules.ts`,
  `src/app/background-sync/sync-rules.spec.ts`

**Interfaces:**
- Produces:
  - `interface CheckIn { readonly createdAt: Date; readonly id: string }`
  - `interface CheckInRequest { readonly checkInId: string; readonly createdAt: Date; readonly idempotencyKey: string; readonly isLate: boolean }`
  - `enum HttpStatus { Conflict = 409, Created = 201, InternalServerError = 500, TooManyRequests = 429, Unauthorized = 401 }`
  - `interface Clock { now(): Date }`; `class ScriptedClock implements Clock` with `constructor(time: Date)`,
    `setTime(time: Date): void`, `now(): Date` (returns a copy).
  - `enum SyncAction { RemoveAndContinue = 'remove-and-continue', Retry = 'retry', Stop = 'stop', StopAndRequireSignIn = 'stop-and-require-sign-in' }`
  - `enum SyncEndReason { QueueEmpty = 'queue-empty', RateLimited = 'rate-limited', RetriesExhausted = 'retries-exhausted', ServerUnreachable = 'server-unreachable', SignInRequired = 'sign-in-required', SkippedSignInRequired = 'skipped-sign-in-required', UnexpectedStatus = 'unexpected-status' }`
  - `interface SyncDecision { readonly action: SyncAction; readonly endReason?: SyncEndReason }`
  - `decideSyncAction(status: number, attemptNumber: number): SyncDecision`
  - `isSentLate(createdAt: Date, sentAt: Date): boolean`
  - Constants: `MAX_ATTEMPTS_PER_RUN = 3`, `LATE_AFTER_HOURS = 72`, `MILLISECONDS_PER_HOUR = 3_600_000`.

- [ ] **Step 1: Write the failing tests** in `sync-rules.spec.ts`, as an `it.each` table of
  `[status, attempt, expected decision]`:
  - 201, 1 → `{ action: RemoveAndContinue }`; 409, 1 → `{ action: RemoveAndContinue }`
  - 500, 1 → `{ action: Retry }`; 500, 2 → `{ action: Retry }`; 500, 3 → `{ action: Stop, endReason: RetriesExhausted }`
  - 429, 1 → `{ action: Stop, endReason: RateLimited }`
  - 401, 1 → `{ action: StopAndRequireSignIn, endReason: SignInRequired }`
  - 418, 1 → `{ action: Stop, endReason: UnexpectedStatus }`
  - `isSentLate`: created `2026-12-14T11:30:00Z`; sent `2026-12-17T10:00:00Z` → false; `2026-12-17T11:30:00Z`
    (exactly 72 h) → false; `2026-12-17T11:30:00.001Z` → true; `2026-12-17T12:00:00Z` → true.
  - `scripted-clock.spec.ts`: `now()` returns the set time; after `setTime` returns the new time; mutating the
    returned `Date` does not change the clock.
- [ ] **Step 2: Run** `npm run test`. Expected: FAIL (modules not found).
- [ ] **Step 3: Implement** the models, enums, constants, `ScriptedClock`, `decideSyncAction` (a `switch` on status
  with a `default` returning UnexpectedStatus) and `isSentLate` (`sentAt - createdAt > LATE_AFTER_HOURS * MILLISECONDS_PER_HOUR`).
- [ ] **Step 4: Run** `npm run test`. Expected: PASS.
- [ ] **Step 5: Commit** `Add check-in models, scripted clock and sync rules`.

### Task 2: Device storage mocks and the UI recorder

**Files:**
- Create: `src/app/device/check-in-queue.models.ts`, `src/app/device/mock-device-check-in-database.ts`,
  `src/app/device/mock-device-check-in-database.spec.ts`, `src/app/device/device-session-store.models.ts`,
  `src/app/device/mock-device-session-store.ts`, `src/app/device/mock-device-session-store.spec.ts`
- Create: `src/app/ui/check-in-recorder.ts`, `src/app/ui/check-in-recorder.spec.ts`

**Interfaces:**
- Consumes: `CheckIn` (Task 1).
- Produces:
  - `interface CheckInQueue { dequeue(): Promise<CheckIn | undefined>; enqueue(checkIn: CheckIn): Promise<void>; peek(): Promise<CheckIn | undefined>; size(): Promise<number>; toArray(): Promise<CheckIn[]> }`
  - `class MockDeviceCheckInDatabase implements CheckInQueue` (in-memory array; `toArray` returns a copy).
  - `interface DeviceSessionStore { isSignInRequired(): Promise<boolean>; markSignedIn(): Promise<void>; markSignInRequired(): Promise<void> }`
  - `class MockDeviceSessionStore implements DeviceSessionStore` (starts signed in).
  - `class CheckInRecorder` with `constructor(queue: CheckInQueue)` and `recordCheckIn(checkIn: CheckIn): Promise<void>`.

- [ ] **Step 1: Write the failing tests:**
  - Database: enqueue C1, C2, C3 → `peek()` is C1 and `size()` stays 3; `dequeue()` returns C1 then C2; `toArray()`
    is `[C1, C2, C3]` in order and changing the returned array does not change the queue; `peek()`/`dequeue()` on an
    empty queue return `undefined`.
  - Session store: starts with `isSignInRequired()` false; true after `markSignInRequired()`; false after
    `markSignedIn()`.
  - Recorder: `recordCheckIn(C1)` then `recordCheckIn(C2)` leaves the queue `[C1, C2]`.
- [ ] **Step 2: Run** `npm run test`. Expected: FAIL.
- [ ] **Step 3: Implement** the interfaces, mocks and recorder. JSDoc on each class says what real component it
  stands in for (encrypted local database; secure session storage; a screen's check-in service).
- [ ] **Step 4: Run** `npm run test`. Expected: PASS.
- [ ] **Step 5: Commit** `Add device storage mocks and check-in recorder`.

### Task 3: Server interface and mock server

**Files:**
- Create: `src/app/server/check-in-server.models.ts`, `src/app/server/server-unreachable-error.ts`,
  `src/app/server/mock-check-in-server.ts`, `src/app/server/mock-check-in-server.spec.ts`

**Interfaces:**
- Consumes: `CheckInRequest`, `HttpStatus` (Task 1).
- Produces:
  - `interface CheckInServer { sendCheckIn(request: CheckInRequest): Promise<number> }`
  - `interface ServerExchange { readonly request: CheckInRequest; readonly status: number }`
  - `class ServerUnreachableError extends Error`
  - `class MockCheckInServer implements CheckInServer` with `constructor(scriptedResponses: readonly number[])`,
    `getCreatedCheckInIds(): string[]`, `getExchanges(): ServerExchange[]`.

- [ ] **Step 1: Write the failing tests:** with responses `[201, 500, 409]`, three requests get 201, 500, 409 in
  order; `getExchanges()` lists all three with their statuses; `getCreatedCheckInIds()` holds only the 201's ID; a
  fourth request rejects with `ServerUnreachableError` and is not added to `getExchanges()`.
- [ ] **Step 2: Run** `npm run test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Copy the scripted list in the constructor; keep a response index.
- [ ] **Step 4: Run** `npm run test`. Expected: PASS.
- [ ] **Step 5: Commit** `Add check-in server interface and scripted mock server`.

### Task 4: Background sync worker

**Files:**
- Modify: `src/app/background-sync/background-sync.models.ts` (add the report)
- Create: `src/app/background-sync/background-sync-worker.ts`, `src/app/background-sync/background-sync-worker.spec.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces:
  - `interface SyncRunReport { readonly endReason: SyncEndReason; readonly exchanges: ServerExchange[]; readonly queueAfterRun: CheckIn[] }`
  - `class BackgroundSyncWorker` with `constructor(queue: CheckInQueue, sessionStore: DeviceSessionStore, server: CheckInServer, clock: Clock)`
    and `runSync(): Promise<SyncRunReport>`.

Algorithm (the tests do not fully fix the structure, so it is given here):

```text
if await sessionStore.isSignInRequired(): return report(SkippedSignInRequired, [])
loop:
  head = await queue.peek(); if undefined: return report(QueueEmpty)
  for attempt = 1..:
    request = { checkInId: head.id, createdAt: head.createdAt, idempotencyKey: head.id,
                isLate: isSentLate(head.createdAt, clock.now()) }
    status = await server.sendCheckIn(request)   // ServerUnreachableError -> return report(ServerUnreachable)
    record exchange; decision = decideSyncAction(status, attempt)
    RemoveAndContinue: await queue.dequeue(); next head
    Retry: next attempt
    Stop: return report(decision.endReason)
    StopAndRequireSignIn: await sessionStore.markSignInRequired(); return report(decision.endReason)
```

Split into private methods to keep complexity ≤ 10.

- [ ] **Step 1: Write the failing tests** (each builds a `MockDeviceCheckInDatabase`, `MockDeviceSessionStore`,
  `MockCheckInServer` and `ScriptedClock` set to `2026-12-14T12:00:00Z`; check-ins at the test's Monday times):
  1. Empty queue → no exchanges, end `QueueEmpty`.
  2. Oldest first: C1, C2 queued, `[201, 201]` → requests in order C1, C2; queue empty; end `QueueEmpty`.
  3. 409 removes and continues: `[409, 201]` → both removed.
  4. 500 then success: `[500, 500, 201]` with C1 → three exchanges for C1; C1 removed.
  5. Third 500 stops and keeps; earlier removals stand: C1, C2, C3 queued, `[201, 500, 500, 500, 201]` → four
     exchanges; queue `[C2, C3]` (C2 still at head); end `RetriesExhausted`.
  6. 429 stops and keeps: C1, C2, `[429]` → one exchange; queue `[C1, C2]`; end `RateLimited`.
  7. 401: `[401]` → queue unchanged; `isSignInRequired()` true; end `SignInRequired`.
  8. Skipped while sign-in required: mark required first → no exchanges; queue unchanged; end `SkippedSignInRequired`.
  9. Responses run out mid-retry: C1, `[500]` → one exchange; C1 still queued; end `ServerUnreachable`.
  10. Request fields: each request's `idempotencyKey` and `checkInId` equal the check-in ID; with the clock at
      `2026-12-17T12:00:00Z`, C4 (`2026-12-14T11:30:00Z`) is sent with `isLate: true` and C5
      (`2026-12-17T09:10:00Z`) with `isLate: false`.
  11. Sequential sending: a hand-written `CheckInServer` stub returns a promise the test resolves by hand and counts
      in-flight calls. With C1, C2 queued: after starting `runSync()` and flushing microtasks, exactly one call is
      pending; resolving it with 201 then flushing gives the second call, and at that moment `queue.peek()` is C2
      (C1 already dequeued) and in-flight count never exceeded 1.
  12. Other errors propagate: a stub that rejects with `new Error('bug')` makes `runSync()` reject with that error.
- [ ] **Step 2: Run** `npm run test`. Expected: FAIL.
- [ ] **Step 3: Implement** `BackgroundSyncWorker`.
- [ ] **Step 4: Run** `npm run test`. Expected: PASS.
- [ ] **Step 5: Commit** `Add background sync worker`.

### Task 5: Scripted replay

**Files:**
- Create: `src/app/replay/replay.models.ts`, `src/app/replay/replay.constants.ts`, `src/app/replay/replay.ts`,
  `src/app/replay/replay.spec.ts`

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces:
  - `interface ScriptedRun { readonly checkInsAddedBefore: readonly CheckIn[]; readonly isUserSignedInBefore: boolean; readonly label: string; readonly responses: readonly number[]; readonly startsAt: Date }`
  - `interface RunResult { readonly label: string; readonly report: SyncRunReport }`
  - `interface FinalState { readonly alreadyOnServerCheckInIds: string[]; readonly createdCheckInIds: string[]; readonly lateCheckInIds: string[]; readonly totalRequests: number }`
  - `interface ReplayResult { readonly finalState: FinalState; readonly runs: RunResult[] }`
  - `SCRIPTED_RUNS: readonly ScriptedRun[]` (Run 1 `Mon 12:00` adds C1–C4, `[201, 500, 500, 201, 409, 429]`;
    Run 2 `Thu 10:00` adds C5, C6, `[401]`; Run 3 `Thu 12:00` signs in, `[201, 500, 500, 500]`), with check-in times
    C1 `2026-12-14T09:00Z`, C2 `09:20`, C3 `10:05`, C4 `11:30`, C5 `2026-12-17T09:10Z`, C6 `09:40`.
  - `replayScriptedRuns(runs: readonly ScriptedRun[]): Promise<ReplayResult>`: one database, session store, recorder
    and clock for the whole replay; a new `MockCheckInServer` and `BackgroundSyncWorker` per run. Created IDs come
    from the mock servers; already-on-server IDs from 409 exchanges; late IDs are unique IDs of requests with
    `isLate`; total requests is the count of exchanges.

- [ ] **Step 1: Write the failing test** `replay.spec.ts` with `SCRIPTED_RUNS`:
  - Run 1 exchanges `C1:201, C2:500, C2:500, C2:201, C3:409, C4:429`; queue `[C4]`; end `RateLimited`.
  - Run 2 exchanges `C4:401` with `isLate` false; queue `[C4, C5, C6]`; end `SignInRequired`.
  - Run 3 exchanges `C4:201` (`isLate` true), `C5:500` ×3; queue `[C5, C6]`; end `RetriesExhausted`.
  - Final: created `['C1', 'C2', 'C4']`; already on server `['C3']`; late `['C4']`; total 11.
- [ ] **Step 2: Run** `npm run test`. Expected: FAIL.
- [ ] **Step 3: Implement** models, constants and `replayScriptedRuns`.
- [ ] **Step 4: Run** `npm run test`. Expected: PASS.
- [ ] **Step 5: Commit** `Replay the three scripted sync runs`.

### Task 6: Console report and entry point

**Files:**
- Create: `src/app/replay/format-replay-report.ts`, `src/app/replay/format-replay-report.spec.ts`
- Modify: `src/app/app.ts`, `src/app/app.spec.ts`, `src/main.ts`

**Interfaces:**
- Consumes: `ReplayResult`, `SCRIPTED_RUNS`, `replayScriptedRuns` (Task 5).
- Produces: `formatReplayReport(result: ReplayResult): string[]`; `buildOutputLines(): Promise<string[]>` (title line,
  then the report).

- [ ] **Step 1: Write the failing tests:**
  - `format-replay-report.spec.ts`: for a hand-built one-run result, the lines are exactly (two-space indents):
    `Run 1 - Mon 12:00`, `  Requests:`, `    1. C1 late=false -> 201 Created`, `  Ended: queue empty`,
    `  Queue after run: (empty)`, blank line, `Final state`, `  Created by server: C1`, `  Already on server: none`,
    `  Sent late: none`, `  Total requests: 1`. Request numbers count across all runs (Run 2's first request is 7).
  - `app.spec.ts`: `await buildOutputLines()` starts with `APP_TITLE`, contains `  Queue after run: C5, C6` and ends
    with `  Total requests: 11`.
- [ ] **Step 2: Run** `npm run test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Status and end-reason labels go in `format-replay-report.constants.ts`. `main.ts` uses
  top-level `await` and prints each line with `console.log`.
- [ ] **Step 4: Run** `npm run test` and `npm run build`, then `npm start`. Expected: tests PASS, build succeeds, and
  the printed report matches the spec's expected results table.
- [ ] **Step 5: Commit** `Print the replay report to the console`.

### Task 7: README

**Files:**
- Modify: `README.md`

- [ ] **Step 1:** Update "Project layout" with the folders `shared`, `device`, `server`, `background-sync`, `ui`,
  `replay` and what each stands for.
- [ ] **Step 2:** Add to "Assumptions" every item from the spec's Assumptions section and the settled rule readings
  (3 attempts include the first send, per check-in, per run; option (a) after the third 500; FIFO equals oldest first;
  `isLate` maps to the test's `late`; requests are strictly sequential).
- [ ] **Step 3:** Add "Running on iOS and Android": secure queue storage (encrypted SQLite such as SQLCipher behind a
  Capacitor plugin, key held in iOS Keychain / Android Keystore; never plain `localStorage`), and background sync
  within OS limits (iOS BGTaskScheduler / background fetch: short, OS-scheduled windows; Android WorkManager with a
  network constraint and backoff; sync on app resume and on connectivity regained; idempotency keys make a sync killed
  mid-request safe to repeat). Check current platform docs before writing; keep it brief.
- [ ] **Step 4:** Add to "AI Suggestions Rejected or Corrected": the sorted store replaced by a FIFO queue, and the
  single service replaced by three named concerns.
- [ ] **Step 5:** Run `npm run test` and `npm run build`. Expected: PASS. Commit `Document assumptions, structure and
  mobile approach`, push, and open the PR following `.claude/rules/pull-request-standards.md`.
