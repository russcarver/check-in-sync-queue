# check-in-sync-queue

Coding test from Scram Systems: an offline check-in queue and its sync logic, written as a TypeScript module with no
UI. A mock server replays three scripted sync runs.

## Requirements

- Node.js 26.13.1 and npm 11.20.0 (pinned in `package.json` `engines` and `.node-version`; `.npmrc` sets
  `engine-strict`, so other versions are refused).

## Scripts

| Command              | What it does                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------- |
| `npm install`        | Install dependencies.                                                                       |
| `npm run build`      | Type-check `src/main.ts` and everything it imports, then bundle it with esbuild to `dist/`. |
| `npm start`          | Build, then run `dist/main.js` with Node.                                                   |
| `npm run test`       | Type-check the spec files, then run the Vitest unit tests once.                             |
| `npm run test:watch` | Run Vitest in watch mode.                                                                   |

## Project layout

- `src/main.ts`: entry point. It prints the lines the program builds with `console.log`, and holds no logic.
- `src/app/`: the program itself. Specs sit next to the code they test (`name.ts` and `name.spec.ts`).

Imports use the `src/*` and `app/*` shortcuts from `tsconfig.json`. esbuild and Vitest both resolve them, so the same
import works in the build and in the tests.

The code keeps three concerns apart. Each sits behind an interface, and each mock is named for the real part of the
mobile app it stands in for:

- `src/app/server/`: the remote check-in API. `CheckInServer`, mocked by `MockCheckInServer`, which replays the
  scripted responses.
- `src/app/device/`: storage on the device, most likely a local database. `CheckInQueue` (first in, first out), mocked
  by `MockDeviceCheckInDatabase`, and `DeviceSessionStore` (the sign-in flag), mocked by `MockDeviceSessionStore`.
- `src/app/background-sync/`: the background task that syncs outside the UI. `BackgroundSyncWorker`, which applies
  the pure rules in `sync-rules.ts`.

Supporting folders:

- `src/app/ui/`: `CheckInRecorder`, what a screen would call to record a check-in. It only enqueues.
  `BackgroundSyncWorker` is the only code that dequeues.
- `src/app/shared/`: the check-in and request models, HTTP status codes and the clock.
- `src/app/replay/`: the test's scripted data, the replay of the three runs, and the console report.

## Architecture

The program is a TypeScript module with no UI. It models the three parts of the mobile app that matter for sync, and
the rules sit in one pure function. Everything below is in `src/app/`.

### Components

Each concern sits behind an interface. The mocks are named for the real part they stand in for, so the same
`BackgroundSyncWorker` would run in the app with real implementations plugged in.

```mermaid
flowchart LR
  subgraph UI["UI side (screens)"]
    Recorder["CheckInRecorder<br/>enqueue only"]
  end

  subgraph Device["Device storage"]
    Queue[("CheckInQueue (FIFO)<br/>MockDeviceCheckInDatabase")]
    Session[("DeviceSessionStore<br/>MockDeviceSessionStore")]
  end

  subgraph Background["Background sync process"]
    Worker["BackgroundSyncWorker<br/>only code that dequeues"]
    Rules["sync-rules.ts<br/>decideSyncAction / isSentLate (pure)"]
    Parser["parseHttpStatus"]
  end

  subgraph Remote["Server"]
    Server["CheckInServer<br/>MockCheckInServer (scripted)"]
  end

  Clock["Clock<br/>ScriptedClock"]

  Recorder -->|enqueue| Queue
  Worker -->|peek / dequeue / toArray| Queue
  Worker -->|isSignInRequired / markSignInRequired| Session
  Worker -->|now| Clock
  Worker -->|sendCheckIn, one at a time| Server
  Worker -->|raw status code| Parser
  Parser -->|ParsedHttpStatus| Rules
  Rules -->|SyncDecision| Worker
```

| Concern         | Interface            | Mock in this repo           | In the real app                              |
| --------------- | -------------------- | --------------------------- | -------------------------------------------- |
| Server          | `CheckInServer`      | `MockCheckInServer`         | REST API called over HTTPS                   |
| Device queue    | `CheckInQueue`       | `MockDeviceCheckInDatabase` | Encrypted SQLite table                       |
| Device session  | `DeviceSessionStore` | `MockDeviceSessionStore`    | Keychain / Keystore-backed secure storage    |
| Background sync | (class)              | `BackgroundSyncWorker`      | Same class, started by an OS background task |
| UI side         | (class)              | `CheckInRecorder`           | The service a check-in screen calls          |
| Time            | `Clock`              | `ScriptedClock`             | The system clock                             |

### Types

```mermaid
classDiagram
  class CheckIn {
    +Date createdAt
    +string id
  }
  class CheckInRequest {
    +string checkInId
    +Date createdAt
    +string idempotencyKey
    +boolean isLate
  }
  class CheckInQueue {
    <<interface>>
    +dequeue() Promise~CheckIn~
    +enqueue(checkIn) Promise~void~
    +peek() Promise~CheckIn~
    +size() Promise~number~
    +toArray() Promise~CheckIn[]~
  }
  class DeviceSessionStore {
    <<interface>>
    +isSignInRequired() Promise~boolean~
    +markSignedIn() Promise~void~
    +markSignInRequired() Promise~void~
  }
  class CheckInServer {
    <<interface>>
    +sendCheckIn(request) Promise~number~
  }
  class Clock {
    <<interface>>
    +now() Date
  }
  class BackgroundSyncWorker {
    +runSync() Promise~SyncRunReport~
  }
  class SyncRunReport {
    +SyncEndReason endReason
    +ServerExchange[] exchanges
    +CheckIn[] queueAfterRun
  }
  class ServerExchange {
    +CheckInRequest request
    +number status
  }

  CheckInQueue <|.. MockDeviceCheckInDatabase
  DeviceSessionStore <|.. MockDeviceSessionStore
  CheckInServer <|.. MockCheckInServer
  Clock <|.. ScriptedClock
  BackgroundSyncWorker --> CheckInQueue
  BackgroundSyncWorker --> DeviceSessionStore
  BackgroundSyncWorker --> CheckInServer
  BackgroundSyncWorker --> Clock
  BackgroundSyncWorker ..> SyncRunReport : returns
  SyncRunReport *-- ServerExchange
  ServerExchange *-- CheckInRequest
  CheckInQueue o-- CheckIn
```

`decideSyncAction` takes a `ParsedHttpStatus`: either `{ isKnown: true, status: HttpStatus }` or
`{ isKnown: false, status: number }`. It returns a `SyncDecision` with one of four `SyncAction` values and, for a stop,
a `SyncEndReason`.

### Sync rules

The rules map each response to an action. The attempt count is per check-in and per run.

| Response              | Action                                    | End reason          |
| --------------------- | ----------------------------------------- | ------------------- |
| 201 or 409            | Remove from the queue, continue           |                     |
| 500, attempt 1 or 2   | Retry the same check-in at once           |                     |
| 500, attempt 3        | Stop, keep the check-in                   | `RetriesExhausted`  |
| 429                   | Stop, keep the check-in                   | `RateLimited`       |
| 401                   | Stop, keep the check-in, require sign-in  | `SignInRequired`    |
| Any other code        | Stop, keep the check-in                   | `UnexpectedStatus`  |
| No response (offline) | Stop, keep the check-in                   | `ServerUnreachable` |

A check-in sent more than 72 hours after it was created is sent with `isLate: true`.

### One sync run

`BackgroundSyncWorker.runSync()` works through the queue one check-in at a time:

```mermaid
stateDiagram-v2
  [*] --> CheckSignIn
  CheckSignIn --> [*]: sign-in required (skipped)
  CheckSignIn --> Peek: signed in
  Peek --> [*]: queue empty
  Peek --> Send: head check-in
  Send --> [*]: no response (unreachable)
  Send --> Decide: status code
  Decide --> Peek: 201 / 409, dequeue
  Decide --> Send: 500 and attempt < 3
  Decide --> [*]: 500 on attempt 3, 429 or unknown (keep)
  Decide --> [*]: 401 (keep, mark sign-in required)
```

### Ladder diagrams

**Recording a check-in.** The UI only adds to the device queue. It never talks to the server.

```mermaid
sequenceDiagram
  actor User
  participant Recorder as CheckInRecorder
  participant Queue as CheckInQueue (device DB)
  User->>Recorder: record check-in (C5, Thu 09:10)
  Recorder->>Queue: enqueue(C5)
  Queue-->>Recorder: stored
  Note over Queue: C5 waits until a sync run sends it
```

**Run 1, Mon 12:00.** Each request waits for its response, and the decision is applied before the next request.

```mermaid
sequenceDiagram
  participant Worker as BackgroundSyncWorker
  participant Session as DeviceSessionStore
  participant Queue as CheckInQueue
  participant Rules as sync-rules
  participant Server as CheckInServer

  Worker->>Session: isSignInRequired()
  Session-->>Worker: false
  Worker->>Queue: peek()
  Queue-->>Worker: C1
  Worker->>Server: sendCheckIn(C1, key C1, late=false)
  Server-->>Worker: 201
  Worker->>Rules: decideSyncAction(201, attempt 1)
  Rules-->>Worker: RemoveAndContinue
  Worker->>Queue: dequeue() removes C1
  Worker->>Queue: peek()
  Queue-->>Worker: C2
  Worker->>Server: sendCheckIn(C2)
  Server-->>Worker: 500
  Worker->>Rules: decideSyncAction(500, attempt 1)
  Rules-->>Worker: Retry
  Worker->>Server: sendCheckIn(C2)
  Server-->>Worker: 500
  Worker->>Rules: decideSyncAction(500, attempt 2)
  Rules-->>Worker: Retry
  Worker->>Server: sendCheckIn(C2)
  Server-->>Worker: 201
  Worker->>Rules: decideSyncAction(201, attempt 3)
  Rules-->>Worker: RemoveAndContinue
  Worker->>Queue: dequeue() removes C2
  Worker->>Server: sendCheckIn(C3)
  Server-->>Worker: 409 (already on server)
  Worker->>Queue: dequeue() removes C3
  Worker->>Server: sendCheckIn(C4)
  Server-->>Worker: 429
  Worker->>Rules: decideSyncAction(429, attempt 1)
  Rules-->>Worker: Stop (RateLimited)
  Worker->>Queue: toArray()
  Queue-->>Worker: [C4]
  Note over Worker,Queue: Run ends. C4 stays at the head.
```

**Runs 2 and 3, Thursday.** A 401 pauses sync until the user signs in again. In Run 3, C4 is 72.5 hours old, so it is
sent late.

```mermaid
sequenceDiagram
  actor User
  participant Worker as BackgroundSyncWorker
  participant Session as DeviceSessionStore
  participant Queue as CheckInQueue
  participant Server as CheckInServer

  Note over Queue: Queue holds C4, C5, C6
  Note over Worker: Run 2, Thu 10:00
  Worker->>Server: sendCheckIn(C4, late=false, 70.5 h old)
  Server-->>Worker: 401
  Worker->>Session: markSignInRequired()
  Note over Worker,Queue: Run ends. Queue unchanged: C4, C5, C6

  User->>Session: signs in again (markSignedIn)

  Note over Worker: Run 3, Thu 12:00
  Worker->>Session: isSignInRequired()
  Session-->>Worker: false
  Worker->>Server: sendCheckIn(C4, late=true, 72.5 h old)
  Server-->>Worker: 201
  Worker->>Queue: dequeue() removes C4
  loop attempts 1 to 3
    Worker->>Server: sendCheckIn(C5)
    Server-->>Worker: 500
  end
  Note over Worker,Queue: Third 500 stops the run. Queue: C5, C6
```

### Replay and output

`src/main.ts` calls `buildOutputLines()`, which replays the test's three scripted runs and formats the result. The
device database and session store carry over between runs. Each run gets a fresh `MockCheckInServer` loaded with that
run's responses.

```mermaid
sequenceDiagram
  participant Main as main.ts
  participant App as buildOutputLines
  participant Replay as replayScriptedRuns
  participant Recorder as CheckInRecorder
  participant Worker as BackgroundSyncWorker
  participant Format as formatReplayReport

  Main->>App: await buildOutputLines()
  App->>Replay: replayScriptedRuns(SCRIPTED_RUNS)
  loop each scripted run
    Replay->>Recorder: recordCheckIn(new check-ins)
    Replay->>Replay: sign in if scripted, set clock, new MockCheckInServer
    Replay->>Worker: runSync()
    Worker-->>Replay: SyncRunReport
  end
  Replay-->>App: ReplayResult (runs + final state)
  App->>Format: formatReplayReport(result)
  Format-->>App: lines
  App-->>Main: lines
  Main->>Main: console.log each line
```

The final state lists the check-ins the server created (from the mock servers' 201s), the ones already on the server
(409s), the ones sent late, and the total number of requests.

## Assumptions

1. Output goes to the console, written with `console.log`.
2. The test asks for the program to run in `/scr/main.ts`. This is read as a typo for `src/main.ts`.
3. The queue persists across runs. A 201 or 409 removes a check-in for good. Each run has its own list of scripted
   responses, used in order.
4. "3 attempts in total" counts the first send: one send plus up to two retries. The count is per check-in and starts
   over for each check-in and each run.
5. After the third 500, the failing check-in stays at the head of the queue and check-ins already removed earlier in
   that run stay removed. In Run 3, C4 was created by the server before C5 failed, so the queue ends as C5, C6.
6. The queue is first in, first out, and check-ins are enqueued in the order they are created, so first in is also
   oldest. The background process peeks at the head and dequeues only on 201 or 409, so a kept check-in stays first.
7. Requests are strictly sequential: each response is handled (queue updated, sign-in flag set) before the next
   request is built.
8. All requests in one run are sent at the run's start time. The scripted times are UTC in the week of Monday
   2026-12-14; any week gives the same result, and UTC avoids daylight-saving shifts.
9. "More than 72 hours" is strict: exactly 72 hours is not late. In Run 2, C4 is 70.5 hours old (not late); in Run 3 it
   is 72.5 hours old (late).
10. The test's `late` flag is named `isLate` in code, because the coding standards require an `is` prefix on booleans.
11. "Created" means the server answered 201. C3's 409 means the server already had it, so it is reported as "already
    on server", not as created.
12. While the app needs sign-in, the background sync does not run and sends nothing. Signing in again (before Run 3)
    clears the flag.
13. When a run's scripted responses run out, the mock server behaves as unreachable (the device is offline). The run
    stops, the check-in is kept, and the unanswered attempt is not counted as a request. The scripted data never
    reaches this case.
14. A status code other than 201, 409, 500, 429 or 401 stops the run and keeps the check-in.
15. The three concerns above stand for a REST API, an encrypted local database on the device, and an OS background
    task. The UI side only adds check-ins.

## Running on iOS and Android

This would ship in an Angular/Ionic/Capacitor app. The interfaces above are where the real parts plug in.

**Storing the queue securely.** `CheckInQueue` would be backed by an encrypted SQLite database, for example
`@capawesome-team/capacitor-sqlite` with SQLCipher (AES-256). The database key is generated on first run and kept in the
iOS Keychain and Android Keystore (for example with `@capawesome-team/capacitor-secure-preferences`), never in the app
bundle, `localStorage` or plain preferences. The sign-in state and tokens go in the same secure store. Each check-in is
written before the screen confirms it, so nothing is lost if the app is killed.

**Syncing in the background within OS limits.** Neither OS lets an app sync whenever it likes:

- iOS schedules background work through BGTaskScheduler (background fetch and processing). The OS decides when it
  runs, and a run gets about 30 seconds.
- Android runs it through WorkManager. Repeating work is at most every 15 minutes, battery optimizations can delay
  it, and a network constraint keeps it from running offline.
- Capacitor's Background Runner wraps both, but it runs JavaScript in a separate, stripped-down engine, not in the
  app's WebView. It has no DOM and cannot call app plugins such as the encrypted database, and its only storage is a
  plain, unencrypted key/value store. Copying the queue there would leave check-ins unencrypted on the device.

**Ways around the Background Runner limit:**

1. **Native background job.** A Swift task on BGTaskScheduler and a Kotlin task on WorkManager each open the SQLCipher
   database, read the key from Keychain / Keystore, and send the requests. Most robust, but the sync rules then exist
   three times (TypeScript, Swift, Kotlin) and can drift apart.
2. **Wake the app's WebView instead.** A background fetch plugin (for example Transistorsoft's) wakes the app and runs
   the normal JavaScript in the main WebView, where `BackgroundSyncWorker` and the database plugin work unchanged, so
   the rules stay in one place. iOS decides when it runs, sometimes rarely.
3. **Server-triggered sync.** A silent push notification wakes the app to sync. Needs push set up, and iOS limits how
   often silent pushes are delivered.
4. **Sync opportunistically.** Sync on launch, on resume and when the network comes back, with no true background sync.
   Simplest and reliable while the app is open, but check-ins wait until the user opens the app.

Recommended: 4 as the baseline with 2 on top, which keeps one TypeScript copy of the rules. Move to 1 only if check-ins
must reach the server without the user opening the app. The choice depends on how soon the server needs a check-in.

So the app would sync at every chance it gets, not on one schedule: when the app opens or returns to the foreground,
when connectivity comes back, and in OS-scheduled background windows. Each run stays short. Because requests go one at a
time and a check-in leaves the queue only after the server confirms it, the OS can stop a run at any point without
losing data. The idempotency key (the check-in ID) makes the resend after an interrupted request safe: the server
answers 409, and the check-in is removed. A 429, or a third 500 in a row, ends the run and the next scheduled window
tries again, which works as natural backoff. A 401 pauses sync until the user signs in. The rules stay in the background
service, not in a screen, because no UI is loaded when the OS wakes the app for a background run.

### Sources and open questions

None of the platform facts above have been checked on a device. They come from:

- [Capacitor Background Runner docs](https://capacitorjs.com/docs/apis/background-runner) (read 2026-12-18): about 30
  seconds per run on iOS, with the OS choosing when; up to 10 minutes on Android (30 seconds recommended); repeating
  work at most every 15 minutes on Android; runner JavaScript has no DOM and no access to app plugins; its key/value
  store is plain UserDefaults / SharedPreferences.
- [Capawesome: encrypting a Capacitor SQLite database](https://capawesome.io/blog/encrypting-capacitor-sqlite-database/)
  (read 2026-12-18): SQLCipher (AES-256) through `@capawesome-team/capacitor-sqlite`, with the key in Keychain /
  Keystore through `@capawesome-team/capacitor-secure-preferences`. Only part of this page was read verbatim.
- Not checked against a source: that Android's side runs on WorkManager (the Capacitor page does not name it), the
  WorkManager network constraint and backoff, whether the Capawesome plugins need a paid subscription, whether a
  WebView-waking background fetch plugin (option 2) keeps access to other plugins such as the encrypted database, and
  how often iOS actually delivers silent pushes (option 3).

Riskiest if wrong, most important first:

1. **The background runner cannot reach the encrypted database.** This drives the design: it is why sync would need
   native code or a native-backed plugin. If it is wrong the design gets simpler; if it is right and missed, background
   sync fails silently.
2. **The roughly 30-second iOS window.** It caps how many check-ins one background run can send.
3. **Plugin licensing.** If the encryption plugins are paid, the storage choice may change.

Checking them on a device would take about half a day: build a small Capacitor app for iOS and Android, trigger a
background run by hand (Xcode's BGTaskScheduler simulate-launch debugger command on iOS, `adb shell cmd jobscheduler
run` on Android), time the run and try the SQLite plugin from inside it, then copy the database file off the device and
confirm it will not open without the key.

## AI Tools Used

- **Claude Code** (Anthropic), with the **Superpowers** plugin (pinned in `.claude/settings.json`), used for project
  setup, planning, implementation, tests and pull request write-ups. The coding standards and workflow it follows are in
  `CLAUDE.md` and `.claude/rules/`.

## AI Suggestions Rejected or Corrected

1. **Console output.** Claude wrote program output with `process.stdout.write` so it would not break the repo's
   `no-console` rule. Russ removed that rule and had the output use `console.log` instead. The output-writer callback
   that went with it was then dropped: the program now returns its output lines and `src/main.ts` prints them.
2. **Queue storage.** Claude first modeled the device store as a list sorted by creation time with remove-by-ID. Russ
   required a real first-in, first-out queue. The store is now `enqueue`, `peek` and `dequeue`.
3. **Separation of concerns.** Claude proposed one sync service applying decisions to a queue store. Russ asked for
   the server, the device storage and the background sync process to be modeled as three separate, named concerns,
   with mocks named for what they stand in for.
