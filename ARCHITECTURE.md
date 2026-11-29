# Settle It: Architecture and Deep Dive

This document describes the system as shipped. It is the reading companion to README.md. PLAN.md is the original specification and build log, and parts of it describe a live model mode that was later removed on purpose. Where PLAN.md and this document disagree, the code and this document describe the shipped system. The second build log entry at the end of PLAN.md records that removal.

## 1. What it is, and why it is built this way

Settle It runs a structured debate between two authored personas on one of three fixed questions:

- `hot-dog-sandwich`: Is a hot dog a sandwich?
- `sf-job-vs-nyc`: Take the SF job offer or stay in NYC?
- `remote-work-default`: Should remote work be the default for knowledge workers?

Each debate follows the same seven phases in order: Opening, Steelman Round, Rebuttal, Cross-Examination, Closing, Judging, Verdict. A separate checker decides whether a debater has restated the other side fairly enough to earn the right to rebut. A separate judge scores the finished debate against a fixed five criterion rubric and issues the verdict.

There is no language model in the system. Every line of debate text comes from an argument bank written ahead of time for that question. The engineering claim is narrow and testable: the protocol around the text is enforced by code, the gate cannot be talked around, the judging math is plain local arithmetic, and a run can be repeated exactly. The text is authored. The enforcement, selection, scoring, streaming, and storage are the system.

That split explains most design choices below. Anything that would need a model, such as a new question or a judgement about whether a restatement is fair in free text, is either authored as data or not offered at all. The custom question form in the picker is present, disabled, and labelled with that reason. The API rejects a custom question with a 400 and the code `CUSTOM_NOT_SUPPORTED`.

## 2. Component map

Server and engine code is CommonJS, Node standard library only. Browser code is native ES modules. There is no build step and there are no npm dependencies.

### Entry, config, and HTTP

| File | Responsibility |
| --- | --- |
| `server/index.js` | Exports `buildApp()`. Loads config, validates every fixture, builds the store and the engine, builds the HTTP server. When run directly, listens on 127.0.0.1 at the configured port. |
| `server/config.js` | `loadConfig()` reads the environment once and returns a frozen `{ store, port }`. Rejects a `SETTLE_IT_STORE` value other than `memory` or `file`. Defaults: store `memory`, port 5177. Legacy live mode variables are ignored because nothing reads them. |
| `server/httpServer.js` | Node `http` server. Parses JSON bodies for POSTs under `/api`, returns a 400 `INVALID_BODY` on malformed JSON, delegates API paths to routes, serves static files from `public/`, and rejects paths that resolve outside `public/`. Unknown HTML requests fall back to `public/index.html`; other misses return a 404 JSON error. Errors are shaped as `{ error: { code, message } }` and stack traces are not sent. |
| `server/routes.js` | Every `/api` handler. See the API table in section 6. Also strips `scoreHints` from personas in any response that includes them, so judging inputs never leak to the client. |
| `server/sse.js` | Server-sent events. Subscriber registry keyed by session id, broadcast helper, and `ensureRun()`, the server side loop that steps a debate to completion. Holds the pacing constant `STREAM_STEP_DELAY_MS` (700). |

### Engine

| File | Responsibility |
| --- | --- |
| `engine/stateMachine.js` | The protocol as data. `STATES` (10 states), `TRANSITIONS` (8 allowed moves, plus `ABORTED` from any non-terminal state), `canTransition()`, `assertTransition()`, and `ProtocolError`. Contains the steelman gate guard on the STEELMAN_ROUND to REBUTTAL move. |
| `engine/debateEngine.js` | Owns a session from creation to completion. Keeps the per session runtime (see section 5), emits turns through the store, applies transitions, dispatches each state to its phase handler, converts handler errors into an ABORTED session, and provides `step()` and `runToCompletion()`. |
| `engine/phaseHandlers.js` | One handler per phase: opening, steelman, rebuttal, cross-examination, closing, judging. Also exports `assertGateResolved()`, the second guard on rebuttal entry. Most protocol behaviour that a reader wants to trace lives here. |
| `engine/argumentSelector.js` | Pure selection functions over a fixture bank: opening, rebuttal, closing, steelman restatement, cross-examination questions and answers. Deterministic sorting only, no randomness. Also exports `hashOrder()`, which no selector currently calls (see section 9). |
| `engine/steelmanChecker.js` | `evaluateSteelman()`, the acceptance rule, the distortion flag wording map, and the constant `MAX_STEELMAN_ATTEMPTS` (3). |
| `engine/judge.js` | Rubric weights and criterion names, weighted total math, scorecard validation, the score adjustments, the tie rule, the margin to confidence table, and verdict construction from fixture templates. |

### Agents and composition

The word agent here means a small module with one job and a validated output shape. None of them call a network or a model.

| File | Responsibility |
| --- | --- |
| `agents/debaterAgent.js` | One `produce*` function per phase. Each one asks the composer for content, validates the result with `compose/validate.js`, and returns it. `renderArguments()` renders an argument list as claim plus evidence, pairs separated by a blank line. |
| `agents/moderatorAgent.js` | Re-exports `narrationFor()` from the moderator templates. Template text only. The moderator announces the debate and the steelman escalation, and nothing else. Phase divider text is written directly in the engine and phase handlers. |
| `agents/judgeAgent.js` | `buildJudgingInput()` only. Filters the transcript to cross-examination answers, filters steelman attempts to accepted ones, and bundles session, personas, steelman status, and verdict templates for `engine/judge.js`. It produces no turns. |
| `compose/composer.js` | `createComposer()` returns the object the debater agent calls. Each method is a thin wrapper over an argument selector function against the current fixture. `composeClosing()` also concatenates the closing parts (see section 4). Its `evaluateSteelman()` delegates to `engine/steelmanChecker.js`. |
| `compose/validate.js` | One small validator per composer output: arguments, steelman, questions, answer, closing, evaluation inputs, and a scorecard validator that forwards to the judge module. Validators check presence and type of the fields the engine relies on. They do not check quality. |

### Data

| File | Responsibility |
| --- | --- |
| `data/fixtures/index.js` | Fixture registry. Holds the three fixtures in a Map keyed by question id, exports `listQuestions()`, `getQuestion()`, `getFixture()`, and the startup validation described in section 7. `registerFixtureForTest()` exists for tests and throws unless `NODE_ENV` is `test`. |
| `data/fixtures/hotDogSandwich.js`, `sfVsNycJob.js`, `remoteWorkDefault.js` | One complete debate bank per question. Shape described in section 7. |
| `data/fixtures/moderatorTemplates.js` | The debate start template and the steelman escalation template, with `{placeholder}` filling. |
| `data/fixtures/judgeNoteTemplates.js` | Scorecard note text. Notes are picked by score band (high at 8 or above, mid at 5 to 7, low below 5), with specific overrides for steelman fidelity based on penalty and attempt count. |
| `data/fixtures/expectedOutcomes.js` | Pinned results for each fixture: outcome, winner, both weighted totals, confidence, confidence label, and turn count. Header comment in the file says these were recorded from real runs and must be updated in the same change as any fixture edit that moves them. |
| `data/transcriptStore.js` | Store factory. Returns a caller supplied store if one is passed, a `FileStore` when config says `file`, otherwise a `MemoryStore`. |
| `data/storeMemory.js` | The default store. Maps for sessions, turns, steelman attempts, scorecards, and verdicts. |
| `data/storeFile.js` | One JSON file per session under `data/sessions/`, or under `SETTLE_IT_SESSIONS_DIR` when that variable is set. |

### Browser

| File | Responsibility |
| --- | --- |
| `public/index.html` | Shell, masthead, footer, font and stylesheet links, and the module script for `app.js`. Fonts load from Google Fonts with local serif and mono fallbacks in CSS, so the page still renders offline in fallback type. |
| `public/app.js`, `public/router.js` | Hash router for three routes: `#/` picker, `#/debate/<id>` room, `#/verdict/<id>` verdict. Each view mount returns a teardown function; the router runs it before mounting the next view, which is what closes the event stream and stops polling on navigation. |
| `public/lib/api.js` | The only browser module that calls `fetch` or `EventSource`. JSON helpers that throw an error carrying the server error code and status, plus `openStream()`. |
| `public/views/questionPicker.js` | Lists the three questions from the API with persona chips, starts a debate on click, and renders the custom question panel disabled when `/api/config` reports custom questions off, which it always does in this build. |
| `public/views/debateRoom.js` | Loads the session and the existing transcript first, renders them, then opens the stream. Handles turn, state, verdict, and done events, and starts the polling fallback on stream error. See section 6. |
| `public/views/verdictView.js` | Loads session, verdict and scorecard, and transcript. Renders the verdict card, reasoning, scorecard table, decisive moments, share tools, and the full transcript in a collapsed section. A 409 from the verdict endpoint shows a not finished message instead of an error page. |
| `public/components/` | Render helpers with no server calls: `personaCard` (plus the shared `esc()` HTML escaping helper), `phaseIndicator` (act list and state to step mapping), `steelmanGateBadge`, `turnBubble` (one renderer for every turn kind), `transcriptFeed`, `scorecardTable`, `verdictCard`, and `shareTools`. |

`public/styles.css` is a single hand written stylesheet implementing DESIGN.md: Chamber Black, Parchment, and Brass, a single left aligned transcript column on a record line, and parchment surfaces only at the bench.


## 3. The protocol

### States and transitions

The 10 states, in the only order a successful run visits them:

`IDLE, OPENING, STEELMAN_ROUND, REBUTTAL, CROSS_EXAMINATION, CLOSING, JUDGING, VERDICT_ISSUED, COMPLETED`

`ABORTED` is the tenth state and the only other terminal state. `TRANSITIONS` in `stateMachine.js` lists the eight forward moves. `canTransition()` returns false for anything else: no skipping, no going back, no self transitions, and no move out of a terminal state. Moving to `ABORTED` is allowed from any non-terminal state. `assertTransition()` throws `ProtocolError` when `canTransition()` is false, and the engine calls it on every transition, so an illegal move aborts the session instead of being ignored.

Two states exist mostly for testability. `VERDICT_ISSUED` separates "the verdict turn was stored and returned" from "the session is closed", so a caller takes one more step to reach `COMPLETED` and receive the done event. `IDLE` separates creation from the start, so `startDebate()` can emit the two setup turns and then move to OPENING.

### The steelman gate, in two layers

Rebuttal is the only guarded transition, and it is guarded twice, on purpose:

1. Transition guard. `canTransition('STEELMAN_ROUND', 'REBUTTAL', session)` returns true only when there are at least two steelman status entries and every entry has `accepted` or `penalty` true, with `attempts` between 1 and 3 inclusive.
2. Handler assertion. `handleRebuttal()` calls `assertGateResolved()` before doing anything else. It walks `session.personaIds` and throws `ProtocolError` unless each persona has `accepted` or `penalty` true.

Either layer alone would hold for the current call paths. Keeping both means a future change that reaches the rebuttal handler by a new route still hits the check, and the tests aim at each layer separately: `tests/stateMachine.test.js` for the guard, and a direct `assertGateResolved()` test in `tests/protocol.test.js` for the handler layer.

### How the checker decides

`evaluateSteelman()` in `engine/steelmanChecker.js` takes the restatement entry, the opponent persona, and the opponent arguments. It does not read the restatement text for meaning. It works from authored metadata:

- The denominator is the opponent persona's `coreClaimIds`. Fixture validation requires exactly two per persona.
- `coveredClaimIds` is the intersection of the entry's `coveredClaimIdsDeclared` with those core ids.
- `coverage` is covered divided by total, rounded to two decimals.
- `accepted` is true if and only if coverage is at least 0.75 and `distortionFlags` is empty. The flags come from the fixture entry. The four known flags are `adds-claim`, `weakens-claim`, `mocks-position`, and `wrong-target`, each with a plain language wording used in the rejection reason.
- The reason is built from the result. Acceptance states the covered count. Rejection quotes the claim text of each missing core claim, looked up in the opponent's argument bank, and words each distortion flag.

One consequence worth knowing when reading a transcript: with exactly two core claims, coverage can only be 0, 0.5, or 1.0, so the 0.75 threshold means both core claims must be covered in every shipped debate. The 0.75 boundary is only distinguishable from "all of them" on a persona with four core claims, which is why the checker test builds a synthetic four claim persona and checks that three of four is accepted and two of three is not.

The checker is the sole acceptance authority and acts as the opponent's proxy. The opponent debater never votes. The feedback turn makes the proxy explicit in the record: it is spoken by the Steelman Checker and begins "On behalf of" plus the opponent's name and role label.

### Attempts, retry, and escalation

Each debater attempts in turn, persona index 0 first. One engine step in the steelman phase does one of three things, tracked by a `stage` field on the runtime: produce an attempt, produce the feedback for the pending attempt, or produce an escalation narration.

- An attempt step picks the restatement entry for that persona and attempt number, checks the text has not already been used by that persona in this session (a repeat throws `ProtocolError`), evaluates it, stores a `SteelmanAttempt` record, updates `steelmanStatus` (attempts, and accepted or penalty), and emits the steelman turn with `meta.accepted` set.
- A feedback step emits the checker turn described above, then advances the loop: next persona on acceptance, same persona with the attempt count raised on rejection, or the escalation stage when attempt 3 was rejected.
- An escalation step emits one moderator narration turn stating that rebuttal will proceed and a steelman penalty applies, sets up the next persona or the rebuttal divider, and relies on the `penalty` flag already set during the failed third attempt.

The cap is the single constant `MAX_STEELMAN_ATTEMPTS`. Fixture validation requires attempt 2 for every persona to declare full coverage with no distortion flags, so any persona who fails attempt 1 in a shipped fixture always recovers on attempt 2. Escalation therefore never happens in the three shipped debates. It is exercised by a synthetic always-fail fixture in `tests/steelman.test.js`, which asserts three attempts, the penalty flag, exactly one escalation turn, and a steelman fidelity score of 2.

## 4. A full run, step by step

`POST /api/debates` creates the session and calls `startDebate()`, which emits two turns before any step is taken: a moderator narration (question title and both persona labels filled into the debate start template) and the Phase 1 phase divider. State moves IDLE to OPENING. After that, each call to `engine.step()` produces at most one stored turn and returns an event object of type `turn`, `verdict`, or `done`.

Turn counts for a clean run with no steelman retries:

| Phase | Turns | Notes |
| --- | --- | --- |
| Setup | 2 | Narration, opening divider |
| Opening | 3 | One turn per debater, steelman divider |
| Steelman | 5 | Attempt plus feedback per debater, rebuttal divider |
| Rebuttal | 3 | One turn per debater, cross-examination divider |
| Cross-Examination | 9 | Four questions and four answers alternating, closing divider |
| Closing | 3 | One turn per debater, judging divider |
| Judging | 2 | One judging note, one verdict turn |
| Total | 27 |  |

Each rejected steelman attempt adds exactly two turns, one steelman and one feedback. Each escalation adds one more. That arithmetic explains the pinned totals in `expectedOutcomes.js`: remote work finishes clean at 27 turns, while the hot dog and SF versus NYC debates take 29 because one persona in each fails attempt 1 and recovers on attempt 2.

Phase by phase:

**Opening.** Persona 0, then persona 1. Each delivers the two highest strength opening arguments from their bank (section 5). The handler records the argument ids as used and delivered, which later phases read. The third step in the phase emits the steelman divider and transitions.

**Steelman Round.** As section 3. The divider at the end of the phase is the step that performs the guarded transition to REBUTTAL.

**Rebuttal.** After `assertGateResolved()`, each debater delivers two rebuttal arguments chosen against the tags of the opponent arguments actually delivered so far. If the first picked argument carries a `concedes` sentence, that sentence is placed at the front of the turn text, separated by a blank line. That is the visible acknowledgement of the point that was just steelmanned. In the shipped banks only the top ranked rebuttal for each persona carries a concession, so the acknowledgement appears when that argument is picked first, which the selection scoring produces for the shipped fixtures.

**Cross-Examination.** The handler builds the whole eight item queue on its first step, then serves one item per step. Persona 1 asks first, to offset persona 0 speaking first everywhere else. Order: B question 1, A answer, B question 2, A answer, A question 1, B answer, A question 2, B answer. Answers are looked up by question id, and an answer entry with a `concedes` sentence has it appended to the answer text. Both the question selection and the answer lookup are described in section 5.

**Closing.** Each debater's closing text is assembled in `composeClosing()` from three authored parts in a fixed order: the closing-seed argument's claim and evidence, the fixture closing entry's `opponentStrongestPoint`, and its `whyWeStillHold`. The turn cites the closing argument id.

**Judging.** First step emits a moderator judging note listing the five criteria. Second step builds the judging input from the stored turns and attempts, scores the debate, stores the scorecard, builds the verdict, stores it, sets `session.verdictId`, and returns a verdict type event carrying the verdict turn (headline plus reasoning). The session is now in VERDICT_ISSUED. The next step transitions to COMPLETED and returns done.

**Failure.** Any error thrown inside a handler aborts the session: state becomes ABORTED, the error message is saved on the session, and `step()` rethrows it wrapped with code `SESSION_ABORTED`. The step route maps that code to a 409. An error thrown after VERDICT_ISSUED is not converted, because the verdict is already stored.

## 5. Selection: how authored content becomes a debate

All selection is in `engine/argumentSelector.js`. Every function filters the bank, scores or sorts with a stated rule, and breaks ties by position in the bank array. There is no random call and no time based input in any selector.

- Opening: filter to the persona's `opening` arguments, sort by `strength` descending, take the top 2. Each persona authors exactly 3, so one opening argument per persona is written but never delivered.
- Rebuttal: filter to the persona's unused `rebuttal` arguments. Score is the count of `respondsToTags` that intersect the opponent's delivered tags, times 10, plus `strength`. Sort by score descending, take the top 2. The times 10 makes one extra tag match outweigh any strength difference, since strength runs 1 to 10. Arguments with no tag match can still fill a slot if fewer than two match, because the sort covers all candidates. `rebuttalFallbackExercised()` reports whether a pick had no intersection, and a test asserts it is false for the shipped fixtures, so on shipped content the fallback is a safety net that stays unused.
- Steelman: exact lookup by persona id and attempt number. No scoring.
- Cross-examination questions: filter to the asker's unused questions. Score is 10 per `targetTags` entry present in the opponent's delivered tags, plus 5 when `targetArgumentId` names a delivered argument. Take the top 2 of the 4 authored per asker.
- Cross-examination answers: exact lookup by question id and answering persona id. Fixture validation guarantees exactly one answer per question.
- Closing: the single highest strength unused `closing-seed` argument. Each persona authors exactly one, so this is a lookup in practice.

Delivery uniqueness is maintained by the runtime, not the selectors alone. The engine passes `usedArgumentIds` into rebuttal and closing selection and records every delivered id. Citation is treated differently from delivery: cross-examination answers and closings may cite an already delivered argument id of the same persona without counting as a second delivery. `tests/protocol.test.js` asserts no argument id is delivered twice across opening, rebuttal, and closing turns in any shipped debate.

`hashOrder()` deserves a plain note. It is an FNV-1a hash of a key and a seed, exported and covered by a determinism test, with a comment saying it exists to rotate equally eligible items. No selector calls it. Selection order today comes entirely from the sort rules above. Treat it as an unused helper, not as part of the selection behaviour.

Determinism has two honest qualifications. Session ids come from `crypto.randomUUID()` (first eight characters) unless a caller supplies one, and every stored record carries wall clock timestamps. Turn text, scorecards, and verdicts are identical across runs. Turn ids and timestamps are not, unless the session id is pinned. The determinism test in `tests/noModel.test.js` does exactly that: it pins the session id and strips timestamps before comparing two full runs.


## 6. Judging

`engine/judge.js` turns authored score hints into a scorecard in three steps, and only three. This is the whole scoring model:

1. Start from the persona's `scoreHints`, one integer per criterion, stored in the fixture.
2. Steelman adjustment to `steelmanFidelity` only. Penalty: set to 2. Accepted on attempt 1: add 1, capped at 10. Accepted on attempt 2: no change. Accepted on attempt 3: subtract 1, floored at 0.
3. Responsiveness adjustment. If the persona has exactly two cross-examination answer turns and every one cites at least one argument id, add 1 to `responsiveness`, capped at 10.

No other criterion moves. Notes are then generated per criterion from the band templates in `judgeNoteTemplates.js`, with steelman notes overridden to describe the actual outcome (penalty, accepted on attempt N, or accepted first try).

The weighted total is `score times weight` summed over the five criteria and rounded to two decimals. Weights: Evidence Quality 0.25, Logic 0.25, Responsiveness 0.20, Steelman Fidelity 0.20, Clarity and Persuasiveness 0.10. `validateScorecard()` runs on the built card before any verdict is issued and rejects a missing criterion, a non-integer or out of range score, a missing note, or a weighted total that disagrees with the recomputed total by more than 0.01.

`issueVerdict()` compares the two totals:

- Margin is the absolute difference, rounded to two decimals.
- Margin below 0.30 is a tie: outcome `tie`, winner and loser null, winner label "Split decision", confidence 0.50, label "Coin flip".
- Otherwise the higher total wins, and confidence comes from the margin alone: below 0.80 gives 0.58 (Lean), 0.80 to 1.49 gives 0.68 (Lean), 1.50 to 2.49 gives 0.80 (Clear), 2.50 and above gives 0.90 (Strong).

Confidence is a label for score separation under this rubric. It is not a probability that the winning position is correct, and the picker page says the same thing in shorter form: verdicts reflect the judging rubric, not ground truth.

Verdict wording comes from the fixture's `verdictTemplates`, keyed `winA`, `winB`, or `tie`. Before use, the judge fills four placeholders: `{criterion1}` and `{criterion2}` with the display names of the two criteria with the largest absolute score gap between the sides, and `{winnerLabel}` and `{loserLabel}`. So the stated reasons always name the criteria that actually separated the sides on that scorecard. Headlines are truncated at 120 characters. When a fixture supplies no templates, `issueVerdict()` falls back to generic wording built from the same two gap criteria. All three shipped fixtures supply templates.

One helper is easy to misread. `applySteelmanPenaltyClamp()` caps `steelmanFidelity` at 3 for a persona with a penalty. `scoreDebate()` does not call it; it sets the score to 2 directly. The clamp exists for a scorecard draft produced outside `scoreDebate()`, a leftover of the removed live mode design, and it is tested directly in `tests/judge.test.js`. In the shipped pipeline the operative penalty value is 2.

## 7. API, streaming, and the browser fallback

| Route | Behaviour |
| --- | --- |
| `GET /api/health` | `{ status: 'ok', engine: 'deterministic', version: '1.0.0' }` |
| `GET /api/config` | Engine name, `customQuestionsEnabled: false`, and `maxSteelmanAttempts`. |
| `GET /api/questions` | The three question summaries with persona names, role labels, and stances. No score hints. |
| `GET /api/questions/<id>` | Question plus personas with `scoreHints` deleted. 404 `NOT_FOUND` for an unknown id. |
| `POST /api/debates` | Body `{ questionId }`. Creates and starts a session, returns 201 with the session and question. Custom question body: 400 `CUSTOM_NOT_SUPPORTED`. Missing id: 400 `INVALID_BODY`. Unknown id: 400 `UNKNOWN_QUESTION`. |
| `POST /api/debates/<id>/step` | Advances one step and returns the event. Completed session: returns a done event. Aborted session: 409 `SESSION_ABORTED`. Unknown session: 404. This route is what tests and non-streaming clients drive. |
| `GET /api/debates/<id>/stream` | SSE, described below. |
| `GET /api/debates/<id>/transcript` | Session state plus all stored turns in sequence order. |
| `GET /api/debates/<id>/verdict` | Verdict plus scorecard. 409 `VERDICT_NOT_READY` until the session is COMPLETED. |
| `GET /api/debates/<id>` | Session, question, and personas with hints stripped. |

The stream route works in this order:

1. Replay. Every stored turn is written first as a turn event, followed by a state event with the current steelman status. A reconnecting client rebuilds the whole room from this replay.
2. If the session is already COMPLETED, the verdict and done events follow and the response ends shortly after.
3. Otherwise the response is registered as a subscriber, a heartbeat comment is written every 15 seconds, and `ensureRun()` is called.

`ensureRun()` is the important piece. The run loop lives in the `sse.js` module registry, keyed by session id, not inside the request handler. A second call while a run is active returns immediately. The loop steps the engine, broadcasts each event, waits `STREAM_STEP_DELAY_MS` (700 ms by default, overridable per stream request with the `SETTLE_IT_STREAM_DELAY_MS` environment variable, which tests set to 0), and stops on done, on a verdict followed by one completion step, on abort, or after a 200 step guard. Disconnecting a client unsubscribes it and clears its timers. It does not stop the loop.

The verdict step is broadcast twice in different shapes: once as a turn event carrying the verdict turn, and once as the verdict event carrying the full verdict object. The browser transcript feed deduplicates by turn id, so the duplicate shape costs nothing in the room.

On the client side, `debateRoom.js` renders the transcript it fetched before opening the stream, then applies stream events through `TranscriptFeed`, which ignores a turn id it has already seen, keeps its list sorted by `seq`, auto-scrolls only when the reader is already near the bottom, and otherwise shows a "New turns below" pill. If the stream reports an error, the view falls back to polling: every 1500 ms it refetches the transcript and the session, appends unseen turns, refreshes the phase indicator and gate badges, and stops when the session completes. That fallback works because the run is owned by the server registry, not by the failed connection. It does not step the debate itself. A client that wants to drive a debate without streaming uses the step route, which is a complete path on its own and is how `tests/api.test.js` runs a debate over HTTP.

Sharing follows the same honesty rule as the rest. Copy link copies the verdict view URL, and the caption under the share buttons states that the link works while this local server is running and the debate is in its history. Copy summary copies a plain text block built from the verdict and totals. Download PNG draws a simplified verdict card on a 1200 by 630 canvas in `shareTools.js`. The PNG is the artifact that survives after the server stops.

## 8. State and storage

There are three kinds of state, and keeping them apart explains the storage limits.

**Stored records.** Sessions, turns, steelman attempts, scorecards, and verdicts go through the store interface: `saveSession`, `getSession`, `appendTurn`, `getTurns`, `saveSteelmanAttempt`, `getSteelmanAttempts`, `saveScorecard`, `getScorecard`, `saveVerdict`, `getVerdict`, and `listSessions` (present on both stores, not exposed by the API). `appendTurn()` is the only place turn sequence numbers and ids are assigned: `seq` is the current turn count plus one, and the id is `turn-<sessionId>-<seq padded to three digits>`. A stored turn is never edited after append. Both stores deep copy on save and on read using JSON serialisation, so a caller mutating a returned object does not mutate the stored record.

**Session record.** The session object carries id, question id and title, mode (the string `deterministic`), state, the two persona ids, the fixture seed, turn count, `steelmanStatus` keyed by persona id (`accepted`, `attempts`, `penalty`), timestamps, verdict id, and an error string that is set only on abort. The engine keeps its own in-process reference as the working copy and saves snapshots through the store.

**Runtime state.** The engine's `runtimes` Map holds what the store does not: the fixture reference, the composer, the set of used argument ids, the list of delivered arguments, the phase sub-step counters (`sub`, `stage`, `personaIdx`, `attempt`), the pending steelman attempt awaiting feedback, prior steelman texts for the repeat check, the built cross-examination queue, and the finished scorecard and verdict. This state exists only in the server process.

The two store implementations differ only in where stored records live:

- Memory store: five Maps. Everything is gone on restart. This is the default.
- File store: one JSON document per session, `{ session, turns, attempts, scorecard, verdict }`, written synchronously in full on every mutation. Reads go through an in-process cache that is filled from disk on first access, so a fresh `FileStore` on the same directory reads back completed debates, which `tests/store.test.js` asserts. There is no locking. The store assumes a single process; two servers writing the same sessions directory would overwrite each other.

The runtime split produces the main storage limit, stated plainly: the file store preserves the record of a debate across a restart, but it does not preserve the ability to continue one. `step()` on a session with no runtime throws "Session runtime not found". A debate that was mid-phase when the server stopped can be read back as a partial transcript. It cannot be resumed. Also note that `data/sessions/` is not listed in `.gitignore`, so running with the file store inside a checkout leaves session JSON files as untracked files.

## 9. Fixtures: the content contract

A fixture is a single JavaScript module exporting one object:

- `question`: id, title, category, context, `custom: false`, the two persona ids, and `fixtureSeed`. The seed is stored on the session and passed to the opening selector, which accepts the parameter and ignores it. Selection is fully ordered by strength, score, and bank position.
- `personas`: exactly two. Each has an id, display name, role label, stance, stance summary, style notes, exactly two `coreClaimIds`, and `scoreHints` for all five criteria as integers from 0 to 10. Persona order matters: index 0 speaks first in every phase except cross-examination questions.
- `arguments`: the bank. Each entry has an id, persona id, phase (`opening`, `rebuttal`, or `closing-seed`), claim, evidence, tags, strength from 1 to 10, `respondsToTags`, and a `concedes` sentence or null.
- `steelmanRestatements`: per persona, entries for attempt numbers 1, 2, and 3, each with text, `coveredClaimIdsDeclared`, and `distortionFlags`.
- `crossExamQuestions`: four per asker, each with target persona, question text, `targetTags`, and a `targetArgumentId`.
- `crossExamAnswers`: exactly one per question, keyed by question id, with the answering persona id, text, cited argument ids, and an optional concession.
- `closings`: one per persona, naming its closing-seed argument id plus the strongest opponent point and why we still hold sentences.
- `verdictTemplates`: `winA`, `winB`, and `tie`, each with headline, reasoning, and decisive moments using the placeholders from section 6.

`validateFixture()` in `data/fixtures/index.js` checks this contract at startup, and `buildApp()` runs it for all three fixtures before the server is created, so a broken bank fails the boot with a named rule instead of failing mid-debate. The checked rules include: exactly 3 opening and 3 rebuttal arguments per persona, at least 2 distinct opening tags, core claims that are the persona's own opening arguments, at least 2 rebuttals intersecting the opponent's opening tags, at least 1 rebuttal with a concession, exactly 1 closing entry pointing at a closing-seed argument, exactly 3 steelman restatements numbered 1 to 3, an attempt 2 entry with full coverage and no distortion flags, exactly 4 cross-examination questions per persona with exactly 1 answer each of 2 to 4 sentences (counted by splitting on periods, a deliberately crude check), and valid score hints.

Evidence strings in the shipped banks use definitions, the stated question context, and everyday examples. No bank cites a named study, a statistic, or a quotation. That is an authoring rule from PLAN.md, kept because invented sources would undercut the evidence criterion the judge claims to score.

The three shipped outcomes, pinned in `expectedOutcomes.js`:

| Question | Winner | Totals | Margin | Confidence | Turns |
| --- | --- | --- | --- | --- | --- |
| Hot dog | Jonah Park (Negative) | 7.70 to 7.35 | 0.35 | 0.58, Lean | 29 |
| SF vs NYC | Priya Nair (Option A) | 8.20 to 7.20 | 1.00 | 0.68, Lean | 29 |
| Remote work | Sofia Marino (Pro) | 8.90 to 7.40 | 1.50 | 0.80, Clear | 27 |


## 10. Tests and what they establish

Run with `node --test tests/*.test.js`. The suite is 37 tests across 11 files, using the Node built-in test runner and the global `fetch` against a server bound to an ephemeral port for the HTTP tests. Current status is recorded in the report that shipped this document; run the suite to get the number for the code in front of you.

| File | Covers |
| --- | --- |
| `tests/stateMachine.test.js` | Every listed transition is accepted with a gate resolved session; skipping, reversing, self, and post-completion moves are rejected; the gate guard blocks rebuttal when one persona is unresolved and allows it on penalty after 3 attempts. |
| `tests/argumentSelector.test.js` | Opening top 2 by strength, rebuttal tag ranking, the fallback fill on a synthetic bank, closing selection, no repeat given used ids, shipped fixtures not exercising the rebuttal fallback, and `hashOrder` determinism. |
| `tests/steelman.test.js` | Coverage at 1.0, 0.5, and the 0.75 boundary; each of the four distortion flags forcing rejection on its own; the attempt cap constant; and the synthetic always-fail run: 3 attempts, penalty set, one escalation turn, fidelity 2. |
| `tests/judge.test.js` | Weighted total math and rounding, every confidence table boundary from 0.30 to 2.50, the tie outcome, scorecard validation rejecting five kinds of bad card, and the penalty clamp helper. |
| `tests/fixtures.test.js` | All shipped fixtures pass validation; a bank with a missing opening argument fails with the `opening-count` rule name; at least two personas across the fixtures fail steelman attempt 1 on coverage. |
| `tests/validate.test.js` | Each composer validator accepts a good shape and throws on a malformed one. |
| `tests/store.test.js` | Memory store sequence numbers with no gaps and the turn id format; file store readback of a completed debate from a fresh store instance on the same directory. |
| `tests/protocol.test.js` | The end to end invariants per fixture: pinned turn count, phase order non-decreasing with all phases present, first rebuttal after the accepted steelman feedback, a steelman turn per persona before any rebuttal, delivery uniqueness, cross-examination shape (4 questions, 4 answers, alternating, persona 1 asks first), pinned expected outcomes, verdict reasoning naming at least two criteria, headline length, decisive moment count, the retry success path, the handler gate assertion, and in-process determinism. |
| `tests/api.test.js` | A full debate over HTTP through the step route ending at 29 turns with the expected winner; error codes for unknown question, custom question, early verdict, and missing session; no `scoreHints` anywhere in question responses; static serving, traversal protection, and the health payload. |
| `tests/sse.test.js` | Stream event order with verdict before done, turn events in sequence order, streamed turns matching the transcript with no duplicate ids, and reconnect replay producing the complete transcript. |
| `tests/noModel.test.js` | Three proofs. A full debate completes while global `fetch` is replaced with a stub that throws and counts calls, and the count stays at zero. Two fresh runs with a pinned session id are deep equal on turns, scorecard, and verdict once timestamps are stripped. A static scan of `engine/`, `agents/`, `compose/`, `server/`, and `data/` finds no provider endpoint, key name, `fetch(` call, or live mode string, and the old `llm/` directory does not exist. |

What this establishes: the protocol is enforced on the tested paths, the gate holds at both layers, selection and judging match their stated rules at their boundaries, the API and stream contracts hold, and the shipped debates are the same on every run.

What it does not establish, stated as plainly in README.md: anything about debate quality beyond the three authored topics. Scores start from authored hints, so a verdict shows the pipeline applied its rules, not that the winning position is right. The checker judges declared coverage metadata, not the fairness of free text, so the tests prove gate mechanics, not semantic judgement. There are no browser tests. The visual checks in the PLAN.md build log (phase indicator and gate badges in a live browser, PNG legibility, the 390 px layout) were recorded as not performed in the builder environment, and nothing in the suite has replaced them since.

## 11. Running it

Requirements: Node 18 or newer. No install step.

```bash
node server/index.js
```

Open http://127.0.0.1:5177, pick a question, and watch. Environment variables:

| Variable | Values | Default | Read by |
| --- | --- | --- | --- |
| `PORT` | port number | 5177 | `server/config.js` |
| `SETTLE_IT_STORE` | `memory` or `file` | `memory` | `server/config.js` |
| `SETTLE_IT_SESSIONS_DIR` | directory path | `data/sessions/` | `data/storeFile.js`, only in file mode |
| `SETTLE_IT_STREAM_DELAY_MS` | milliseconds per streamed step | 700 | `server/routes.js`, per stream request; tests set 0 |

Tests and the scripted demo:

```bash
node --test tests/*.test.js
bash demo.sh
```

`demo.sh` runs the full suite, then runs one hot dog debate in process through `buildApp()`, `createSession()`, `startDebate()`, and `runToCompletion()`, and prints the final state, turn count, both totals, and the verdict headline and reasoning.

## 12. Extending it

**Add a question.** This is the intended extension and it is data work, not code work. Write a new module in `data/fixtures/` following the contract in section 9, import it in `data/fixtures/index.js` and add it to the fixture array, run the tests, and record the new entry in `expectedOutcomes.js` from a real run. Startup validation will name the first contract rule the bank breaks. Nothing in the engine, routes, or views needs to change, because everything downstream reads the fixture shape. Budget for the writing: per persona, 3 openings, 3 rebuttals, 1 closing seed, 3 steelman restatements, 4 questions, and answers to the opponent's 4 questions, plus closings and verdict templates.

**Add a store.** Implement the eleven store methods from section 8 with the same semantics (append assigns `seq` and the turn id, reads return copies), then wire the new kind into `createStore()` in `data/transcriptStore.js` and allow the new value in `loadConfig()`. The engine and routes only use the interface. Keep the single process assumption in mind before choosing anything file based.

**Change the rubric.** Weights, criteria, and display names live in `engine/judge.js`, and fixture validation checks the same five hint keys in `data/fixtures/index.js`. The browser duplicates the display labels and weights in `public/components/scorecardTable.js`, so a rubric change touches both places, plus `expectedOutcomes.js`, since totals will move. The judge note bands live in `data/fixtures/judgeNoteTemplates.js`.

**Change protocol wording.** Moderator templates are in `data/fixtures/moderatorTemplates.js`. Phase divider texts are string literals in `engine/debateEngine.js` and `engine/phaseHandlers.js`. Act titles and subtitles shown in the room are in `public/components/phaseIndicator.js`, separate from the divider text stored on turns.

**Add a phase or change the order.** This is deliberately not a plug-in change. It requires a new entry in `TRANSITIONS` and `STATES`, a handler in `phaseHandlers.js`, a dispatch branch in `debateEngine.js`, fixture content for the phase, act entries in `phaseIndicator.js`, a rendering branch in `turnBubble.js`, and new protocol tests. The closed transition table is the point of the design; expect to touch every layer.

**Add an API route.** Add the handler in `server/routes.js` following the existing pattern: match the path, shape errors as `{ error: { code, message } }`, and strip `scoreHints` from any persona object before it leaves. Browser calls go through `public/lib/api.js` only.

## 13. Known limitations

- Three questions, ever, until someone authors a fourth bank. There is no custom question support and no path to one in the code.
- The checker does not evaluate restatement text. It trusts `coveredClaimIdsDeclared` and `distortionFlags` authored on the fixture entry. The gate proves that rebuttal can be blocked, retried, and penalised by code. It does not prove that a restatement is actually fair.
- Scores are authored hints with two narrow adjustments (section 6). A different hint set produces a different winner with the same transcript mechanics. Verdicts are pipeline evidence, not argument truth.
- Escalation and the penalty path never occur in the shipped debates, because validation requires attempt 2 to always succeed. They are real code paths covered only by a synthetic test fixture.
- A debate cannot be resumed after a server restart, in either store mode. The file store preserves records, not runtimes (section 8).
- One server process is assumed throughout: runtimes live in a Map, SSE subscribers live in a Map, and the file store writes whole files with no locking.
- `hashOrder()` is unused by the selectors, and `fixtureSeed` is stored and passed to the opening selector, which ignores it. Both are leftovers from an earlier selection design.
- The scorecard table in the browser orders and labels criteria differently from the engine's display names, following DESIGN.md: it shows Strength of Argument, Use of Evidence, Fairness of Steelman, Responsiveness, and Clarity, while verdict reasoning uses the engine names (Evidence Quality, Logic, and so on). The underlying keys and totals are the same.
- The judge name on the scorecard (The Hon. A. Whitmore, Presiding) and the case number (0147) are fixed display constants. They do not vary by session and are not stored on the verdict.
- Google Fonts is the one external request in the page. Offline, the app still runs and falls back to local serif and mono stacks, but the type is not the designed type.
