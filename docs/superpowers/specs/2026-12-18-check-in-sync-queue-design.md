# Check-In Sync Queue: Design

Status: draft for Russ's review (2026-12-18).

## Intent

This is a coding test for Scram Systems. It asks for an offline check-in queue and its sync logic as a TypeScript
module with no UI, a mock server that replays three scripted sync runs, console output for each run, and an automated
test for each rule. If it succeeds, the same design would move into an Angular/Ionic/Capacitor mobile app, so the code
should show how that app would split the work, not only produce the right numbers.

## Goals

- Follow every rule in the test exactly, and state each assumption in the README.
- Keep three concerns apart, each with its own interface and a mock named for what it stands in for (Russ's request):
  1. **Server:** the remote API that receives check-ins. Mocked by a server that replays scripted responses.
  2. **Device storage:** the queue lives on the device, most likely in a local database. Mocked by an in-memory device
     database.
  3. **Background sync process:** runs outside the UI and is the only code that removes check-ins from the queue after
     talking to the server. The UI only adds check-ins, through its own small service.
- Keep the sync rules in a pure function so each rule can be tested on its own.
- Print, for each run, the requests made and the queue after the run. Then print the final state: which check-ins the
  server created, which were sent late, and the total number of requests.

## Non-goals

- No UI, no real HTTP, no real persistence, no real background scheduling. The README describes how the real app would
  do those.
- No timers or delays. The test says to retry a 500 immediately.

## Anti-goals

- The UI or a screen deciding what leaves the queue. On iOS and Android a background sync runs without any UI loaded,
  so rules placed there would never run.
- Getting the right output by hard-coding it. The output must come from running the rules against the scripted data.

## Source data (from the test, verbatim values)

Check-ins created: C1 Mon 09:00; C2 Mon 09:20; C3 Mon 10:05; C4 Mon 11:30; C5 Thu 09:10; C6 Thu 09:40.

| Sync run                                   | Scripted server responses (in order) |
| ------------------------------------------ | ------------------------------------ |
| Run 1, Mon 12:00                           | 201, 500, 500, 201, 409, 429         |
| Run 2, Thu 10:00 (C5, C6 added offline)    | 401                                  |
| Run 3, Thu 12:00 (user signed in again)    | 201, 500, 500, 500                   |

The test asks for, per run: the requests made and the queue contents after the run. Then the final state: which
check-ins the server created, which were sent late, and the total number of requests. It also asks for automated tests
for each rule, and a README section on secure queue storage on iOS and Android and background sync within OS limits.

## Rules as settled with Russ

1. Send queued check-ins oldest first, one per request. The queue is first in, first out, and check-ins are enqueued
   in the order they are created, so the head of the queue is always the oldest. Each request carries the check-in ID as its
   idempotency key.
2. 201 or 409: remove the check-in from the queue and continue with the next one.
3. 500: retry the same check-in at once. "3 attempts in total" counts the first send, so it is one send plus up to two
   retries. The count is per check-in and starts over for each check-in and each run. After the third 500 the run
   stops. The failing check-in stays in the queue, and check-ins already removed earlier in that run stay removed
   (Russ chose this reading, "option a").
4. 429: stop the run and keep the check-in.
5. 401: stop the run, keep the check-in, and mark the app as needing sign-in.
6. A check-in sent more than 72 hours after it was created is sent with late = true.
7. A run ends when the queue is empty, the run is stopped, or its scripted responses run out.
8. The queue persists across runs. Each run has its own list of scripted responses, used in order.

## Assumptions (to go in the README)

Each of these is a call Claude proposed and Russ did not object to, or one marked as the builder's call:

- All requests in one run are sent at the run's start time. The clock does not move during a run.
- "More than 72 hours" is strict: exactly 72 hours is not late.
- The scripted times are UTC, on the week of Monday 2026-12-14 (so Thursday is 2026-12-17). Any week gives the same
  result; UTC avoids daylight-saving shifts.
- "Created" means the server answered 201. A 409 means the server already had the check-in; it is reported separately
  as "already on server", not as created.
- While the app needs sign-in, the background sync does not run. It sends nothing and reports that it was skipped.
  Russ's note for Run 3 ("user signed in again") clears the flag before Run 3.
- When the scripted responses run out, the mock server behaves as if it were unreachable (the device is offline). The
  background process stops the run and keeps the check-in. That unanswered attempt is not counted as a request.
- A status code outside the five in the rules stops the run and keeps the check-in. This is the safe choice for a real
  server; the scripted data never hits it.
- Check-ins are enqueued in the order they are created (the device clock only moves forward), so first in, first out
  is the same as oldest first.
- The three concerns above, and their mock names, stand for parts of the real app: a REST API, a local database on the
  device, and a background task (iOS BGTaskScheduler, Android WorkManager, or a Capacitor background runner).

## Expected results

| Run             | Requests (status)                                                 | Queue after   | Notes                  |
| --------------- | ----------------------------------------------------------------- | ------------- | ---------------------- |
| 1, Mon 12:00    | C1 201; C2 500, 500, 201; C3 409; C4 429                          | C4            | Stopped by 429         |
| 2, Thu 10:00    | C4 401 (C4 is 70.5 h old, not late)                               | C4, C5, C6    | App needs sign-in      |
| 3, Thu 12:00    | C4 201 late (72.5 h); C5 500, 500, 500                            | C5, C6        | Stopped after 3rd 500  |

Final state: the server created C1, C2 and C4; C3 was already on the server; C4 was sent late; 11 requests in total.

## Approaches

1. **Decision function plus separate services (chosen by Russ).** A pure function turns a response status and attempt
   number into a decision. A background sync worker applies decisions to the device queue and talks to the server
   through an interface. Chosen because it most closely mirrors how the real app would be built, and each rule can be
   tested on its own.
2. **One sync service with the rules inline.** Less code, but every rule can only be tested through the whole service.
3. **Fully functional, no classes.** Easiest to test, but further from how an Angular app calls a server, and
   synchronous where real HTTP is async.

## Design

All code is under `src/app/`, grouped by concern. Interfaces go in `*.models.ts`, enums in `*.enums.ts`, constants in
`*.constants.ts`, as the coding standards require. Server and storage interfaces are async (they return promises), as
real HTTP and a real database would be.

### Shared

- `CheckIn`: `id` and `createdAt` (a `Date`).
- `CheckInRequest`: what is sent to the server: `checkInId`, `createdAt`, `idempotencyKey` (the check-in ID) and
  `isLate`. The test calls the flag `late`; the coding standards require an `is` prefix for booleans, so the model uses
  `isLate` and the README says it maps to the test's `late`.
- `HttpStatus` enum: `Created = 201`, `Conflict = 409`, `TooManyRequests = 429`, `Unauthorized = 401`,
  `InternalServerError = 500`.
- `Clock` interface with `now(): Date`. A scripted clock is set to each run's time.

### 1. Server (`src/app/server/`)

- `CheckInServer` interface: `sendCheckIn(request: CheckInRequest): Promise<HttpStatus>`. It rejects with a
  `ServerUnreachableError` when there is no connection.
- `MockCheckInServer` implements it. It is loaded with one run's scripted responses and answers each request with the
  next one in order. It records every request it answered with its status, and the IDs it answered 201 (the check-ins
  it "created"). With no responses left it rejects with `ServerUnreachableError`.

### 2. Device storage (`src/app/device/`)

- `CheckInQueue` interface, a first-in, first-out queue (Russ's requirement): `enqueue(checkIn)`,
  `peek(): Promise<CheckIn | undefined>`, `dequeue(): Promise<CheckIn | undefined>`, `toArray(): Promise<CheckIn[]>`
  (for reporting) and `size()`. The worker peeks at the head, sends it, and dequeues only on 201 or 409. A check-in
  that is kept (500 after three attempts, 429, 401, unreachable) is never taken off, so it stays at the head rather
  than moving to the back.
- `MockDeviceCheckInDatabase` implements it in memory. In the app this would be an encrypted local database.
- `DeviceSessionStore` interface: `isSignInRequired()`, `markSignInRequired()`, `markSignedIn()`. Mocked by
  `MockDeviceSessionStore`. It is kept apart from the queue because sign-in state is not queue data.

### 3. Background sync process (`src/app/background-sync/`)

- `sync-rules.ts` (pure, no I/O):
  - `decideSyncAction(status, attemptNumber): SyncDecision`, where `SyncDecision` is one of: remove and continue;
    retry; stop and keep; stop, keep and require sign-in. Unknown status: stop and keep.
  - `isSentLate(createdAt, sentAt): boolean`, true when more than 72 hours have passed.
  - `MAX_ATTEMPTS_PER_RUN = 3` and `LATE_AFTER_HOURS = 72` in `sync-rules.constants.ts`.
- `BackgroundSyncWorker`, built with the check-in queue, session store, server and clock. `runSync()` performs one run:
  if sign-in is required it returns a skipped report; otherwise it loops: take the oldest check-in, build its request
  (with `isLate` from the clock), send it, ask `decideSyncAction`, and apply the decision to the queue and session
  store. A `ServerUnreachableError` stops the run and keeps the check-in. It returns a `SyncRunReport`: the requests
  sent with their statuses, why the run ended, and the queue afterwards.
- Requests are strictly sequential (Russ's requirement). The worker awaits each `sendCheckIn` and finishes applying
  its decision (queue removal, sign-in flag) before it builds the next request. It never sends requests in parallel or
  starts the next one while a response is pending.
- This is the only code that removes check-ins from the queue.

### UI side (`src/app/ui/`)

- `CheckInRecorder`: what a screen would call to create a check-in. It only enqueues. It never dequeues.

### Replay and output (`src/app/replay/`)

- `replay.constants.ts`: the six check-ins with their times, and the three runs with their times and scripted
  responses, all taken from the test.
- `replayScriptedRuns()`: records C1 to C4, runs Run 1, records C5 and C6, runs Run 2, marks the user signed in, runs
  Run 3. Each run gets a fresh `MockCheckInServer` with that run's responses; the device database and session store
  carry over. Returns the three run reports and the final state.
- `formatReplayReport()`: turns that result into lines of text. `buildOutputLines()` in `app.ts` returns them and
  `src/main.ts` prints them with `console.log`. Because the run is async, `main.ts` awaits it.
- Output shape (exact wording is the builder's call):

  ```text
  Run 1 - Mon 12:00
    1. C1 late=false -> 201 Created
    2. C2 late=false -> 500 Internal Server Error
    ...
    Ended: rate limited (429)
    Queue after run: C4
  ...
  Final state
    Created by server: C1, C2, C4
    Already on server: C3
    Sent late: C4
    Total requests: 11
  ```

## Testing

One or more tests per rule, written test-first:

- `sync-rules.spec.ts`: a table of status and attempt number to expected decision, covering 201, 409, 500 on attempts
  1 to 3, 429, 401 and an unknown status. `isSentLate` at 72 hours exactly (false), just over (true), and well under.
- `background-sync-worker.spec.ts`: oldest-first order; remove and continue on 201 and 409; retry on 500 and success on
  the third attempt; stop after the third 500 with earlier removals kept; stop on 429; stop on 401 and sign-in
  required; skipped while sign-in is required; stop when responses run out; empty queue sends nothing; each request
  carries the check-in ID as its idempotency key and the right `isLate`. A sequencing test uses a server stub whose
  responses the test releases by hand. It proves that while one request is pending no other request is sent (at most
  one in flight), and that when the next request arrives the previous decision has already been applied (for example,
  the previous check-in is already gone from the device queue).
- `mock-check-in-server.spec.ts`, `mock-device-check-in-database.spec.ts`, `check-in-recorder.spec.ts`: the mocks
  behave as described.
- `replay.spec.ts`: the full replay matches the expected results table above.
- `format-replay-report.spec.ts`: the printed lines for a small known result.

## Left to the builder

- Exact output wording and layout.
- Exact file names inside each folder, as long as the three concerns stay in their own folders.
- Whether `SyncDecision` is a union type or an enum plus fields.

## README updates

- The assumptions above, and the three-concern split with what each mock stands for.
- The section the test asks for: how the queue would be stored securely on iOS and Android, and how sync would run in
  the background within OS limits.
- Add to "AI Suggestions Rejected or Corrected": Claude proposed a store sorted by creation time with remove-by-ID;
  Russ required a real first-in, first-out queue. Also: Claude proposed one sync service applying decisions to a queue store;
  Russ asked for the server, device storage and background process to be modeled as three named concerns.
