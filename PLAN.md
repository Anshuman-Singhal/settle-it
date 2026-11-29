# Settle It: Plan

Version: 1.0
Status: Planner deliverable, ready for builder
Stack summary: Node 18+ stdlib only, no dependencies, no build pipeline, one local command

## 1. Overview, Goals, Non-Goals

### 1.1 Overview

Settle It is an AI deliberation room. A user brings a question or an argument, playful or serious. Two debater agents with distinct, opposing stances debate the question live in the browser under a strict, enforced protocol. A separate steelman checker enforces the central rule: no agent may rebut a position until that agent has restated the opposing position fairly and the restatement has been accepted. A judge agent, which never debates, scores both sides against a fixed rubric and issues a verdict with reasoning, per-criterion scores, and a calibrated confidence value. The finished verdict is rendered as a shareable card.

The demo ships in deterministic mock mode by default, following the fate portfolio pattern: the full protocol, transcript, judging, and UI run end to end with prewritten fixture argument banks, zero API keys, and zero network calls. Live LLM mode is optional, behind environment variables, and implements the same interfaces so the engine, API, and UI do not change.

### 1.2 Product principles

1. Protocol over improvisation. Phase order, turn order, and the steelman gate are enforced by a state machine in code, not by prompts alone.
2. Steelman before rebuttal. This is the signature mechanic and must be visible in the UI, not hidden in logic.
3. Judging is separate and auditable. The judge sees the full transcript, the steelman outcomes, and the rubric. Scores are structured data, not free text only.
4. Deterministic demo first. A reviewer can run one command, pick a fixture question, watch a coherent debate unfold turn by turn, and reach a verdict every time.
5. Shareable outcome. Every completed debate produces a stable verdict view and a downloadable verdict card image generated in the browser.

### 1.3 Goals

G1. A user can start a debate from a fixture question picker in under 3 clicks and watch it unfold turn by turn without refreshing the page.
G2. The debate engine enforces this exact phase order: Opening Statements, Steelman Round, Rebuttal, Cross-Examination, Closing Statements, Judging, Verdict. No phase can be skipped or reordered by an agent.
G3. The steelman gate blocks every rebuttal until an accepted steelman attempt exists for that debater against that opponent. Rejection, feedback, and retry are first class transcript events.
G4. Every argument is structured data (claim, evidence, tags) so the judge, the transcript renderer, and tests can inspect it, not only display it.
G5. The judge produces a JudgeScorecard and a Verdict for every completed debate, including tie handling and a confidence value derived from the score margin by a documented formula.
G6. The web app has three views: question picker, live debate room, and verdict view with a shareable verdict card.
G7. Mock mode is fully deterministic: the same question id and the same seed produce the identical transcript, scorecard, and verdict on every run.
G8. Live mode is optional and isolated: setting the documented environment variables swaps the LLM client implementation without changing engine, API, or UI code.
G9. Automated tests prove protocol compliance (phase order, gate enforcement, retry limits) and judge consistency on fixtures.
G10. The project runs locally with one documented command and no install step beyond Node 18+ itself.

### 1.4 Non-goals

N1. No user accounts, authentication, or saved user profiles.
N2. No persistent hosted backend, no database server, no deployment requirement. Local file or in-memory storage only, as specified in Section 3.
N3. No real-time multiplayer. One viewer session starts and watches one debate. Multiple debates may exist, but debaters are never human.
N4. No free-form live debate on arbitrary user questions in mock mode. Custom questions are accepted only in live mode (see Section 6.4). In mock mode the custom question form is visible but disabled with an explanation.
N5. No claim that fixture debates prove LLM reasoning quality. Fixture evals prove protocol and determinism only (see Section 10.4).
N6. No audio, video, avatars with lip sync, or voice input.
N7. No editing of a debate after it starts, no branching timelines, no rematch negotiation between agents beyond the defined protocol.
N8. No external analytics, tracking, or third party embeds.

## 2. Architecture

### 2.1 Stack choice and justification

Chosen stack: Node 18+ standard library only.

Justification (brief): The web app is JavaScript, so using Node keeps server, engine, fixtures, and tests in one language with no transpilation. Node 18+ provides http, fs, path, crypto, and global fetch in the standard library, which covers the server, server-sent events streaming, file storage, id generation, and the optional live LLM client. No framework, no npm dependencies, and no build step are needed, which satisfies the one-command local run constraint and keeps the demo reproducible.

Rejected alternative: Python 3 stdlib only. It would work for the server and engine, but it would force a language split between backend and frontend and a less natural fit for server-sent events handling in this small codebase. The builder must not mix stacks.

Runtime facts:
- Entry point: server/index.js
- Start command (the only documented command): node server/index.js
- Default port: 5177, overridable with the PORT environment variable
- Default bind: 127.0.0.1
- package.json exists only to declare the start script and Node engine range. It declares zero dependencies. The builder must not run or require npm install for the demo.

### 2.2 Component diagram (text)

```
+---------------------------------------------------------------+
| Web App (public/, plain HTML, CSS, JS, no build)              |
|  QuestionPickerView | DebateRoomView | VerdictView            |
|  PhaseIndicator | TranscriptFeed | VerdictCard | ShareTools   |
+------------------------+--------------------------------------+
                         | HTTP JSON + Server-Sent Events
                         v
+---------------------------------------------------------------+
| Web Server (server/, Node http stdlib)                        |
|  httpServer.js: static files, routing, SSE connections        |
|  routes.js: REST handlers, input validation, error shaping    |
+------------------------+--------------------------------------+
                         | in-process calls only
                         v
+---------------------------------------------------------------+
| Debate Engine (engine/)                                       |
|  debateEngine.js: owns one DebateSession, drives the loop     |
|  stateMachine.js: states, allowed transitions, guards         |
|  phaseHandlers.js: one handler per phase                      |
|  argumentSelector.js: mock argument selection, no repeats     |
+----------+-------------------+------------------+-------------+
           |                   |                  |
           v                   v                  v
+------------------+ +------------------+ +-------------------+
| Debater Agents   | | Steelman Checker | | Judge Agent       |
| agents/          | | engine/          | | agents/           |
| debaterAgent.js  | | steelmanChecker  | | judgeAgent.js     |
| moderatorAgent.js| | .js              | | engine/judge.js   |
+------------------+ +------------------+ +-------------------+
           |                   |                  |
           +-------------------+------------------+
                               v
+---------------------------------------------------------------+
| LLM Client Interface (llm/)                                   |
|  llmClient.js: interface contract                             |
|  mockClient.js: deterministic fixture-backed implementation   |
|  liveClient.js: optional provider calls via global fetch      |
+------------------------+--------------------------------------+
                         v
+---------------------------------------------------------------+
| Data Layer (data/)                                            |
|  fixtures/: question, persona, and argument banks (JS modules)|
|  transcriptStore.js: session and transcript persistence       |
|  storeMemory.js: default store | storeFile.js: JSON file store|
+---------------------------------------------------------------+
```

### 2.3 Components and responsibilities

#### 2.3.1 Debate Engine (engine/debateEngine.js, engine/stateMachine.js, engine/phaseHandlers.js)

Responsibilities:
- Create a DebateSession from a Question and two Personas (function createSession(questionId, options)).
- Own the single authoritative current state for a session.
- Advance exactly one turn at a time via step(sessionId), so the UI can stream turns and tests can step deterministically.
- Ask stateMachine.js whether a transition is legal before performing it (function canTransition(fromState, toState, session)).
- Emit Turn objects and system events to the Transcript Store and to SSE subscribers.
- Never generate argument text itself. It requests content from Debater Agents through the LLM Client interface.
- Enforce turn order, retry counters, and the steelman gate guard described in Section 4.5.
- On any handler error in mock mode, abort the session with state ABORTED and a recorded error event. Mock mode handlers must not throw in normal fixture runs; an abort in a fixture run is a test failure.

Key functions:
- createSession(questionId, options) returns DebateSession
- startDebate(sessionId) returns void, transitions IDLE to OPENING
- step(sessionId) returns StepResult { turn: Turn or null, event: SessionEvent or null, state: string, done: boolean }
- runToCompletion(sessionId, onTurn) returns DebateSession, a convenience loop over step for tests and non-streaming clients
- getSession(sessionId) returns DebateSession or null

#### 2.3.2 Debater Agents (agents/debaterAgent.js)

Responsibilities:
- Represent one Persona in one session. One instance per persona per session.
- Produce phase-specific outputs on request from the engine: opening argument set, steelman restatement, rebuttal argument set, cross-examination questions, cross-examination answers, closing statement.
- In mock mode, obtain content only through argumentSelector.js and fixture restatement and question banks. Never invent text.
- In live mode, build prompts from the Persona, the Question, the transcript so far, and the phase instruction, then call the LLM Client.
- Return structured results matching Section 3 schemas, never raw UI strings only.

Key functions (all take a context object and return the named shape):
- produceOpening(ctx) returns Argument[]
- produceSteelman(ctx) returns { restatementText: string, restatementClaimIds: string[] }
- produceRebuttal(ctx) returns Argument[]
- produceCrossExamQuestions(ctx) returns CrossExamQuestion[]
- produceCrossExamAnswer(ctx, question) returns { answerText: string, citedArgumentIds: string[] }
- produceClosing(ctx) returns { text: string, citedArgumentIds: string[] }

Context object DebateContext fields: sessionId, question, selfPersona, opponentPersona, phase, transcript (Turn[]), acceptedSteelman (SteelmanAttempt or null), feedback (string or null, from a rejected steelman attempt), usedArgumentIds (string[]).

#### 2.3.3 Moderator Agent (agents/moderatorAgent.js)

Responsibilities:
- Produce the deterministic system narration turns: debate start announcement, phase divider text, steelman rejection notice, steelman escalation notice, and judging start notice.
- In mock mode all moderator text comes from templates in data/fixtures/moderatorTemplates.js with question and persona names substituted.
- In live mode moderator text stays template based. The moderator never calls the LLM. This keeps protocol language identical across modes.
- The moderator never argues, never scores, and never issues the verdict.

Key function: narrationFor(eventType, ctx) returns string.

#### 2.3.4 Steelman Checker (engine/steelmanChecker.js)

Responsibilities:
- Judge one steelman restatement against the opponent position it claims to restate.
- Act as the opponent proxy for acceptance. There is no separate opponent confirmation call in either mode; the checker is the acceptance authority, and the transcript records the acceptance as being on behalf of the opponent persona. This is an explicit design decision to keep the protocol deterministic and testable.
- Return a structured SteelmanEvaluation, never only a boolean.
- In mock mode, compute coverage from fixture metadata (see Section 4.5.2). In live mode, call the LLM Client with a fixed evaluation prompt and parse the same structure.

Key function: evaluateSteelman(input) returns SteelmanEvaluation, where input is { restatementText, restatementClaimIds, opponentArguments: Argument[], opponentPersona }.

SteelmanEvaluation shape is defined in Section 3.6.

#### 2.3.5 Judge Agent and Judge Scorer (agents/judgeAgent.js, engine/judge.js)

Responsibilities:
- judgeAgent.js assembles the judging input at the JUDGING state: full transcript, both accepted steelman attempts, gate penalty flags, and the rubric from Section 5.
- engine/judge.js computes the JudgeScorecard. In mock mode scores come from deterministic fixture score hints adjusted by documented computed factors (Section 5.4). In live mode scores come from the LLM Client returning the scorecard JSON shape, validated field by field, with invalid responses retried once and then treated as a session error.
- judge.js, not the LLM, computes weighted totals, the winner, the outcome, and the confidence. Aggregation math is always local code in both modes, so calibration is testable.
- The judge never produces debate turns and never revises scores after the verdict is issued.

Key functions:
- buildJudgingInput(session) returns JudgingInput
- scoreDebate(judgingInput) returns JudgeScorecard
- issueVerdict(session, scorecard) returns Verdict

#### 2.3.6 Transcript Store (data/transcriptStore.js, data/storeMemory.js, data/storeFile.js)

Responsibilities:
- Persist DebateSession objects, ordered Turn arrays, SteelmanAttempt records, the JudgeScorecard, and the Verdict.
- Default implementation: storeMemory.js, a Map keyed by sessionId. Data is lost on server restart. This is acceptable for the demo and must be stated in the README.
- Optional implementation: storeFile.js, enabled with SETTLE_IT_STORE=file, writes one JSON file per session under data/sessions/ and reloads on read. No locking beyond a single process is required.
- Provide append-only turn writes. A stored Turn is never mutated; corrections are new turns.
- Provide listSessions() for debugging only. It is not exposed in the public API.

Interface (every store implements all of these):
- saveSession(session) returns void
- getSession(sessionId) returns DebateSession or null
- appendTurn(sessionId, turn) returns Turn (with assigned seq)
- getTurns(sessionId) returns Turn[] in seq order
- saveSteelmanAttempt(sessionId, attempt) returns void
- saveScorecard(sessionId, scorecard) returns void
- saveVerdict(sessionId, verdict) returns void

#### 2.3.7 Web Server (server/httpServer.js, server/routes.js, server/sse.js)

Responsibilities:
- Serve static files from public/ with correct content types for .html, .css, .js, .png, .svg, and .json. Reject path traversal outside public/.
- Implement the REST API in Section 7 by delegating to the Debate Engine and Transcript Store.
- Implement SSE streaming in server/sse.js: one subscriber set per sessionId, heartbeat comments every 15 seconds, clean removal on client disconnect.
- Validate all request bodies, return the error shape in Section 7.5, and never leak stack traces to clients.
- Read configuration from environment variables once at startup (Section 6.3).

#### 2.3.8 Web App (public/)

Responsibilities:
- Render the three views in Section 8, driven only by the REST API and SSE stream. No debate logic in the browser beyond display state.
- Show the phase indicator, the steelman gate status per debater, and the live transcript as turns arrive.
- Render the verdict card from the Verdict and JudgeScorecard JSON and provide the share tools in Section 8.6.
- Work with no build step, no modules from a CDN, and no network access in mock mode. Use plain script tags in a documented load order, or native ES modules with type=module. The builder must pick native ES modules and use relative imports only.

#### 2.3.9 Fixture Loader (data/fixtures/index.js)

Responsibilities:
- Export listQuestions() returning Question summaries, getQuestion(questionId) returning the full Question with personas and argument bank, and getModeratorTemplates().
- Validate fixtures at server startup in mock mode: every fixture must satisfy the completeness rules in Section 9.4. Startup fails fast with a named validation error if a fixture is incomplete. This prevents a half written bank from producing a broken demo at runtime.

#### 2.3.10 LLM Client Interface (llm/llmClient.js)

Responsibilities:
- Define the single interface all content generation passes through, so mock and live modes are interchangeable.
- Interface methods (each returns a Promise in live mode; mock implementations may return values directly and callers must await uniformly):
  - generateOpening(ctx)
  - generateSteelman(ctx)
  - generateRebuttal(ctx)
  - generateCrossExamQuestions(ctx)
  - generateCrossExamAnswer(ctx, question)
  - generateClosing(ctx)
  - evaluateSteelman(input)
  - generateScorecard(judgingInput)
- llmClient.js exports createClient(config) which returns the mock client when config.mode is mock and the live client when config.mode is live.
- No engine or agent file may import liveClient.js or mockClient.js directly. All access goes through createClient. This is a testable architectural rule.

## 3. Data Model

All schemas are JSON shapes. Field names are exact. Types in parentheses are descriptive; stored values are plain JSON. All ids are strings. All timestamps are ISO 8601 UTC strings generated by the server. The debate seed is an integer.

### 3.1 Question

```json
{
  "id": "hot-dog-sandwich",
  "title": "Is a hot dog a sandwich?",
  "category": "playful",
  "context": "A definitional debate about food categories, everyday usage, and what counts as a sandwich.",
  "custom": false,
  "personaIds": ["hot-dog-yes", "hot-dog-no"],
  "fixtureSeed": 11
}
```

Fields:
- id (string, required, slug, unique across fixtures)
- title (string, required, the question as shown to the user)
- category (string, required, one of: playful, career, policy, custom)
- context (string, required, one or two sentences framing the stakes)
- custom (boolean, required, true only for live mode user questions)
- personaIds (array of exactly 2 persona ids, required, order defines first speaker: index 0 speaks first in Opening)
- fixtureSeed (integer, required for fixtures, drives deterministic selection in Section 4.4)

### 3.2 Persona (Stance)

```json
{
  "id": "hot-dog-yes",
  "questionId": "hot-dog-sandwich",
  "displayName": "Mira Chen",
  "roleLabel": "Affirmative",
  "stance": "Yes, a hot dog is a sandwich.",
  "stanceSummary": "A sandwich is defined by structure: a filling held by a bread product. A hot dog meets that test.",
  "coreClaimIds": ["hd-y-open-1", "hd-y-open-2"],
  "styleNotes": "Precise, definition first, uses everyday examples.",
  "scoreHints": {
    "evidenceQuality": 7,
    "logicalCoherence": 8,
    "responsiveness": 7,
    "steelmanFidelity": 8,
    "clarityPersuasiveness": 7
  }
}
```

Fields:
- id (string, required, unique)
- questionId (string, required)
- displayName (string, required, fictional debater name)
- roleLabel (string, required, for example Affirmative, Negative, Pro, Con, Option A, Option B)
- stance (string, required, one sentence)
- stanceSummary (string, required, two sentences maximum)
- coreClaimIds (array of Argument ids, required, the claims a fair steelman must cover; references the persona own argument bank)
- styleNotes (string, required, display and live prompt guidance only, never scored)
- scoreHints (object, required for fixtures, used by mock judging in Section 5.4; each value is an integer 0 to 10; keys are exactly the five rubric criteria in camelCase)

### 3.3 Argument

```json
{
  "id": "hd-y-open-1",
  "personaId": "hot-dog-yes",
  "phase": "opening",
  "claim": "A hot dog matches the structural definition of a sandwich: a filling served in a split bread roll.",
  "evidence": "Standard dictionary definitions describe a sandwich as two or more slices of bread, or a split roll, with a filling between them. A hot dog bun is a split roll and the sausage is the filling.",
  "tags": ["definition", "structure"],
  "strength": 8,
  "respondsToTags": [],
  "concedes": null
}
```

Fields:
- id (string, required, unique across all fixtures, prefixed per fixture and persona per Section 9.3)
- personaId (string, required)
- phase (string, required, one of: opening, rebuttal, closing-seed; cross-examination answers use phase cross-exam-answer in answer banks, see Section 9.2)
- claim (string, required, one sentence)
- evidence (string, required, one to three sentences; may cite a definition, a fact pattern from the fixture context, or a concrete example; fixtures must not invent named studies, statistics, or quotations)
- tags (array of strings, required, at least 1, used for rebuttal targeting, cross-examination targeting, and coverage checks)
- strength (integer 1 to 10, required, fixture author assessment, used by mock argument selection tie-breaking and mock judging adjustments)
- respondsToTags (array of strings, required, empty for opening arguments; for rebuttal arguments, the opponent tags this argument answers)
- concedes (string or null, required, an optional honest concession sentence used for closing and cross-examination answers; null when none)

### 3.4 DebateSession

```json
{
  "id": "sess-7f3a21",
  "questionId": "hot-dog-sandwich",
  "questionTitle": "Is a hot dog a sandwich?",
  "mode": "mock",
  "state": "OPENING",
  "personaIds": ["hot-dog-yes", "hot-dog-no"],
  "seed": 11,
  "turnCount": 0,
  "steelmanStatus": {
    "hot-dog-yes": { "accepted": false, "attempts": 0, "penalty": false },
    "hot-dog-no": { "accepted": false, "attempts": 0, "penalty": false }
  },
  "createdAt": "2026-10-20T00:00:00.000Z",
  "updatedAt": "2026-10-20T00:00:00.000Z",
  "verdictId": null,
  "error": null
}
```

Fields: id, questionId, questionTitle (denormalized for display), mode (mock or live), state (a state from Section 4.2), personaIds (exactly 2), seed, turnCount, steelmanStatus (object keyed by personaId, each value has accepted boolean, attempts integer, penalty boolean), createdAt, updatedAt, verdictId (string or null), error (string or null, set only in state ABORTED).

### 3.5 Turn

```json
{
  "id": "turn-sess-7f3a21-004",
  "sessionId": "sess-7f3a21",
  "seq": 4,
  "phase": "steelman",
  "state": "STEELMAN_ROUND",
  "speakerType": "debater",
  "speakerPersonaId": "hot-dog-yes",
  "speakerLabel": "Mira Chen (Affirmative)",
  "kind": "steelman",
  "text": "The strongest version of the opposing view is that a sandwich needs two separate slices of bread, and that ordinary speakers simply do not call a hot dog a sandwich.",
  "argumentIds": [],
  "steelmanAttemptId": "steel-sess-7f3a21-yes-1",
  "meta": { "accepted": true },
  "createdAt": "2026-10-20T00:00:00.000Z"
}
```

Fields:
- id (string, required, format turn-{sessionId}-{seq zero padded to 3})
- sessionId (string, required)
- seq (integer, required, starts at 1, increments by 1, no gaps, assigned by the Transcript Store)
- phase (string, required, one of: setup, opening, steelman, rebuttal, cross-exam, closing, judging, verdict)
- state (string, required, engine state during which the turn was emitted)
- speakerType (string, required, one of: moderator, debater, checker, judge, system)
- speakerPersonaId (string or null, required, null unless speakerType is debater)
- speakerLabel (string, required, display name)
- kind (string, required, one of: narration, phase-divider, opening, steelman, steelman-feedback, rebuttal, cross-question, cross-answer, closing, judging-note, verdict, error)
- text (string, required, the rendered text the user reads)
- argumentIds (array of strings, required, arguments cited or delivered in this turn; empty for narration)
- steelmanAttemptId (string or null, required, set on steelman and steelman-feedback turns)
- meta (object, required, kind specific extras; for steelman turns meta.accepted is boolean; for cross-question turns meta.targetPersonaId and meta.questionIndex are set; otherwise an empty object is allowed)
- createdAt (string, required)

Rendering rule: a debate turn of kind opening, rebuttal, or closing is rendered from its Argument list by the agent before the Turn is stored: text is the claims joined in order, each followed by its evidence, separated by a blank line. The stored text is authoritative for display; argumentIds preserve structure for judging and tests.

### 3.6 SteelmanAttempt and SteelmanEvaluation

SteelmanAttempt (stored record):

```json
{
  "id": "steel-sess-7f3a21-yes-1",
  "sessionId": "sess-7f3a21",
  "debaterPersonaId": "hot-dog-yes",
  "opponentPersonaId": "hot-dog-no",
  "attemptNumber": 1,
  "restatementText": "The strongest version of the opposing view is that a sandwich requires two separate slices of bread, and that everyday usage never treats a hot dog as a sandwich, so the category should follow usage.",
  "restatementClaimIds": ["hd-n-open-1", "hd-n-open-2"],
  "evaluation": {
    "accepted": true,
    "coverage": 1.0,
    "coveredClaimIds": ["hd-n-open-1", "hd-n-open-2"],
    "missingClaimIds": [],
    "distortionFlags": [],
    "reason": "Restatement covers both core claims and adds no claim the opponent did not make."
  },
  "createdAt": "2026-10-20T00:00:00.000Z"
}
```

Fields: id (format steel-{sessionId}-{short persona key}-{attemptNumber}), sessionId, debaterPersonaId (the restater), opponentPersonaId (the position being restated), attemptNumber (integer starting at 1), restatementText, restatementClaimIds (claim ids the restater asserts it covered), evaluation (SteelmanEvaluation, below), createdAt.

SteelmanEvaluation (returned by the checker, embedded in the attempt):

```json
{
  "accepted": true,
  "coverage": 1.0,
  "coveredClaimIds": ["hd-n-open-1"],
  "missingClaimIds": [],
  "distortionFlags": [],
  "reason": "One sentence, specific, naming what was covered or missed."
}
```

Fields:
- accepted (boolean, required)
- coverage (number 0 to 1, required, covered core claims divided by total core claims, rounded to 2 decimals)
- coveredClaimIds (array of strings, required)
- missingClaimIds (array of strings, required)
- distortionFlags (array of strings, required; each entry is a short code from this fixed list: adds-claim, weakens-claim, mocks-position, wrong-target; empty means no distortion)
- reason (string, required, specific and tied to claim ids, never generic praise)

Acceptance rule (both modes): accepted is true if and only if coverage is greater than or equal to 0.75 and distortionFlags contains no entry. The checker proposes coveredClaimIds and distortionFlags; engine/steelmanChecker.js computes coverage and the accepted boolean locally in both modes, so the threshold cannot drift between modes. In live mode the LLM proposes coverage inputs (coveredClaimIds, distortionFlags, reason) and local code applies the rule.

### 3.7 CrossExamQuestion

```json
{
  "id": "cx-hot-dog-yes-1",
  "askerPersonaId": "hot-dog-yes",
  "targetPersonaId": "hot-dog-no",
  "questionText": "If two separate slices are required, is a sandwich made on a split sub roll not a sandwich?",
  "targetTags": ["structure", "definition"],
  "targetArgumentId": "hd-n-open-1"
}
```

Fields: id, askerPersonaId, targetPersonaId, questionText, targetTags (array, at least 1), targetArgumentId (string or null; the specific opening or rebuttal argument being pressed).

Cross-examination answers are stored as Turn objects of kind cross-answer. No separate answer schema is stored.

### 3.8 JudgeScorecard

```json
{
  "id": "score-sess-7f3a21",
  "sessionId": "sess-7f3a21",
  "criteria": ["evidenceQuality", "logicalCoherence", "responsiveness", "steelmanFidelity", "clarityPersuasiveness"],
  "perPersona": {
    "hot-dog-yes": {
      "evidenceQuality": 7,
      "logicalCoherence": 8,
      "responsiveness": 7,
      "steelmanFidelity": 9,
      "clarityPersuasiveness": 7,
      "weightedTotal": 7.65,
      "notes": {
        "evidenceQuality": "Relied on a clear definitional source pattern.",
        "logicalCoherence": "Structure test applied consistently.",
        "responsiveness": "Answered the two-slice objection directly.",
        "steelmanFidelity": "Steelman accepted on first attempt with full coverage.",
        "clarityPersuasiveness": "Plain language, one repeated example."
      }
    },
    "hot-dog-no": {
      "evidenceQuality": 7,
      "logicalCoherence": 7,
      "responsiveness": 8,
      "steelmanFidelity": 6,
      "clarityPersuasiveness": 8,
      "weightedTotal": 7.15,
      "notes": {
        "evidenceQuality": "Usage examples were concrete.",
        "logicalCoherence": "Usage argument held together.",
        "responsiveness": "Strongest answers in cross-examination.",
        "steelmanFidelity": "Steelman accepted on second attempt.",
        "clarityPersuasiveness": "Most quotable framing in the debate."
      }
    }
  },
  "weights": {
    "evidenceQuality": 0.25,
    "logicalCoherence": 0.25,
    "responsiveness": 0.2,
    "steelmanFidelity": 0.2,
    "clarityPersuasiveness": 0.1
  },
  "createdAt": "2026-10-20T00:00:00.000Z"
}
```

Fields: id (format score-{sessionId}), sessionId, criteria (the fixed ordered list of 5 keys above), perPersona (object keyed by personaId; each value has the 5 criteria as integers 0 to 10, a weightedTotal number rounded to 2 decimals, and notes with one short sentence per criterion), weights (the fixed object in Section 5.2), createdAt.

Validation rule: any scorecard with a missing criterion, a non-integer score, a score outside 0 to 10, or a missing note is invalid and must be rejected by engine/judge.js before a verdict is issued.

### 3.9 Verdict

```json
{
  "id": "verdict-sess-7f3a21",
  "sessionId": "sess-7f3a21",
  "questionId": "hot-dog-sandwich",
  "questionTitle": "Is a hot dog a sandwich?",
  "outcome": "win",
  "winnerPersonaId": "hot-dog-yes",
  "winnerLabel": "Mira Chen (Affirmative)",
  "loserPersonaId": "hot-dog-no",
  "margin": 0.5,
  "confidence": 0.62,
  "confidenceLabel": "Lean",
  "headline": "Affirmative wins on definition and steelman fidelity.",
  "reasoning": "Two to four sentences summarizing why the winner scored higher, naming at least two criteria and one moment from cross-examination or the steelman round.",
  "decisiveMoments": [
    "Steelman round: Affirmative restated the usage argument at full coverage on the first attempt.",
    "Cross-examination: Negative conceded that a split sub roll is sold as a sandwich."
  ],
  "scorecardId": "score-sess-7f3a21",
  "sharePath": "/#/verdict/sess-7f3a21",
  "createdAt": "2026-10-20T00:00:00.000Z"
}
```

Fields:
- id (format verdict-{sessionId})
- sessionId, questionId, questionTitle
- outcome (one of: win, tie)
- winnerPersonaId (string, or null when outcome is tie)
- winnerLabel (string, or the exact string "Split decision" when outcome is tie)
- loserPersonaId (string, or null when outcome is tie)
- margin (number, absolute difference of weightedTotals, rounded to 2 decimals)
- confidence (number 0.5 to 0.95, computed by Section 5.5; for a tie it is fixed at 0.5)
- confidenceLabel (one of: Coin flip, Lean, Clear, Strong; mapping in Section 5.5)
- headline (one sentence, maximum 120 characters)
- reasoning (two to four sentences, must reference at least two criteria by their display names from Section 5.1)
- decisiveMoments (array of 2 or 3 strings, each tied to a phase and a transcript event)
- scorecardId
- sharePath (client route for the verdict view)
- createdAt

### 3.10 SessionEvent (streaming envelope)

SSE messages and step results use this envelope:

```json
{
  "type": "turn",
  "sessionId": "sess-7f3a21",
  "state": "STEELMAN_ROUND",
  "turn": { "id": "turn-sess-7f3a21-004" },
  "steelmanStatus": {
    "hot-dog-yes": { "accepted": false, "attempts": 0, "penalty": false }
  }
}
```

Fields: type (one of: turn, state, verdict, done, error, heartbeat), sessionId, state (current engine state after the event), turn (a full Turn object when type is turn, otherwise omitted; the example above abbreviates it), steelmanStatus (included on every turn and state event), verdict (a full Verdict object when type is verdict, otherwise omitted).

## 4. Debate Protocol

### 4.1 Protocol summary

One debate has exactly two debaters, one steelman checker, one moderator, and one judge. Debaters alternate in a fixed order set by Question.personaIds: persona at index 0 is Debater A, persona at index 1 is Debater B. Debater A speaks first in Opening, Steelman, Rebuttal, and Closing. In Cross-Examination, Debater B asks first, to balance the first speaker advantage. The engine produces one Turn per step call so the UI can pace the reveal.

### 4.2 State machine

States (exact strings, used in DebateSession.state, Turn.state, API responses, and tests):

1. IDLE: session created, no turns yet.
2. OPENING: opening statements are being delivered.
3. STEELMAN_ROUND: steelman attempts, evaluations, and feedback.
4. REBUTTAL: rebuttal arguments. Entry is guarded by the steelman gate (Section 4.5.4).
5. CROSS_EXAMINATION: questions and answers.
6. CLOSING: closing statements.
7. JUDGING: judge scoring, no debater turns.
8. VERDICT_ISSUED: verdict stored, session readable, stream sends the verdict event and then done.
9. COMPLETED: terminal success state, reached immediately after VERDICT_ISSUED processing finishes. The API reports COMPLETED for finished debates. VERDICT_ISSUED exists so tests can assert the verdict was emitted before completion closed the session.
10. ABORTED: terminal failure state, reachable from any non-terminal state on an unrecoverable error.

Allowed transitions (stateMachine.js must encode exactly this table and reject all others):

| From | To | Guard |
|---|---|---|
| IDLE | OPENING | startDebate called |
| OPENING | STEELMAN_ROUND | both opening turns stored |
| STEELMAN_ROUND | REBUTTAL | gate resolved for both debaters (accepted, or retries exhausted with penalty flag set) |
| REBUTTAL | CROSS_EXAMINATION | both rebuttal turns stored |
| CROSS_EXAMINATION | CLOSING | all 4 questions asked and answered (2 per debater) |
| CLOSING | JUDGING | both closing turns stored |
| JUDGING | VERDICT_ISSUED | valid scorecard stored |
| VERDICT_ISSUED | COMPLETED | verdict event emitted |
| any non-terminal | ABORTED | unrecoverable error recorded |

There are no backward transitions, no self transitions, and no transition into REBUTTAL except from STEELMAN_ROUND. stateMachine.js exports TRANSITIONS (the table as data), canTransition(from, to, session), and assertTransition(from, to, session) which throws a named ProtocolError.

### 4.3 Phase by phase specification

For each phase: entry condition, exact step sequence, what each agent produces, and the turns emitted. Turn counts below are exact for a normal run with no steelman retries. Retries add turns only in the Steelman Round, as specified there.

#### 4.3.1 Setup (no state; occurs inside createSession and startDebate)

- The server loads the Question and its two Personas and creates the DebateSession in state IDLE.
- startDebate emits Turn seq 1: kind narration, speakerType moderator, text from the moderator template debate-start with the question title and both persona labels substituted.
- startDebate emits Turn seq 2: kind phase-divider, phase opening, text "Phase 1: Opening Statements".
- State moves IDLE to OPENING.

#### 4.3.2 Opening Statements (state OPENING)

Step sequence: Debater A opening, then Debater B opening, then auto-advance.

Each debater produces: exactly 2 Arguments with phase opening, selected per Section 4.4 in mock mode or generated in live mode. The debater agent renders them into one Turn of kind opening.

Turns emitted: 2 (one per debater). After the second, the engine emits a phase-divider Turn for the Steelman Round (phase steelman, text "Phase 2: Steelman Round. Each debater must restate the opposing position fairly before any rebuttal.") and moves to STEELMAN_ROUND.

Rules: No argument in Opening may reference an opponent argument (respondsToTags must be empty). No rebuttal language is checked in mock mode beyond fixture authoring; live mode opening prompts must instruct the model to state its own case only.

#### 4.3.3 Steelman Round (state STEELMAN_ROUND)

Step sequence: Debater A attempt loop, then Debater B attempt loop, then gate resolution check.

Each debater produces, per attempt: one restatement (restatementText plus restatementClaimIds) of the opponent position. The checker produces one SteelmanEvaluation per attempt. The moderator produces feedback narration on rejection only.

Turns emitted per attempt: 1 steelman Turn by the debater (with steelmanAttemptId set, meta.accepted set after evaluation), followed by 1 steelman-feedback Turn by the checker (speakerType checker, speakerLabel "Steelman Checker") whose text is the evaluation reason plus, on rejection, the specific missing claims written in plain language. On acceptance the feedback turn text confirms acceptance and names the covered claims. Feedback turns are mandatory in both outcomes so the gate is visible in the transcript and the UI.

Full gate mechanics, retries, and escalation are specified in Section 4.5. Do not implement the steelman round in phaseHandlers.js without following Section 4.5 exactly.

After both debaters have an accepted attempt or an escalated penalty resolution, the engine emits a phase-divider Turn for Rebuttal and moves to REBUTTAL.

#### 4.3.4 Rebuttal (state REBUTTAL)

Entry guard: the transition guard in Section 4.5.4 must pass. phaseHandlers.js rebuttal handler must also assert, at handler start, that session.steelmanStatus has an entry for both personas and that each entry has accepted true or penalty true. If neither holds for a persona, the handler throws ProtocolError and the session aborts. This double check is intentional defense in depth, and tests target both layers.

Each debater produces: exactly 2 Arguments with phase rebuttal, chosen so their respondsToTags intersect the opponent opening tags (mock selection rule in Section 4.4). Rendered as one Turn of kind rebuttal per debater.

Turn order: Debater A, then Debater B. Turns emitted: 2, plus a phase-divider Turn for Cross-Examination at the end of the phase. The divider text is "Phase 3 is complete. Phase 4: Cross-Examination."

Additional rule: the first sentence of each rebuttal Turn text in fixture data must acknowledge the steelmanned point before answering it (fixture authoring rule, Section 9.4). In live mode the rebuttal prompt must include the accepted restatement and instruct the model to reference it in the first sentence. Tests check the fixture rule on fixture text only.

#### 4.3.5 Cross-Examination (state CROSS_EXAMINATION)

Counts (exact): each debater asks exactly 2 questions, total 4 questions, each answered once, total 4 answers. Turns emitted: 8 (alternating cross-question and cross-answer), plus a closing phase-divider Turn for Closing Statements.

Order (exact): B question 1, A answer 1, B question 2, A answer 2, A question 1, B answer 1, A question 2, B answer 2. Debater B asks first per Section 4.1.

How questions are generated:
- Mock mode: argumentSelector.js selectCrossExamQuestions(bank, askerPersonaId, opponentArguments, usedQuestionIds) returns 2 CrossExamQuestion objects from the asker fixture question bank. Selection prefers questions whose targetTags intersect the tags of opponent arguments actually delivered in Opening or Rebuttal and whose targetArgumentId, when set, matches a delivered argument. Ties break by fixture bank order. A question id is never repeated within a session.
- Live mode: the asker agent receives the opponent delivered arguments and is prompted to produce exactly 2 questions, each targeting a different delivered argument, each under 40 words, each a genuine question ending with a question mark. Output is parsed into CrossExamQuestion objects with generated ids. Invalid output (wrong count, missing question mark) is regenerated once; a second failure aborts the session.

How answers are produced:
- Mock mode: selectCrossExamAnswer(bank, question, selfPersona) looks up the answer bank entry keyed by question id (Section 9.2). Every fixture question in a question bank must have exactly one answer bank entry on the target persona. The answer is rendered as a cross-answer Turn with argumentIds set to the answer entry citedArgumentIds. If the answer entry has a concedes value, the answer text is the answer text followed by the concession sentence. Answer length in fixtures: 2 to 4 sentences.
- Live mode: the answering agent receives its own delivered arguments, its stance, and the question. Prompt rules: answer the question directly in the first sentence, stay consistent with its own delivered claims, concede a narrow point if the question exposes one rather than evading, maximum 90 words. No new evidence categories may be introduced that contradict the fixture style rule in Section 3.3 (no invented named studies or statistics); the prompt must state this.

Checker and judge involvement: none during this phase. The judge later reads all 8 turns as responsiveness evidence.

#### 4.3.6 Closing Statements (state CLOSING)

Each debater produces: one closing statement consisting of 1 Argument with phase closing-seed rendered together with a summary paragraph. Concretely, produceClosing returns text built as: the closing argument claim and evidence, then one sentence naming the strongest opponent point (from the accepted steelman), then one sentence stating why its own position still holds. Fixture closing banks provide these three parts as separate fields (Section 9.2) and the agent concatenates them in that order. Live mode prompts must require the same three part structure.

Turn order: Debater A, then Debater B. Turns emitted: 2, plus a phase-divider Turn for Judging (phase judging, text "Phase 6: Judging. The judge is scoring the full transcript."). State moves to JUDGING.

#### 4.3.7 Judging (state JUDGING)

No debater turns. The moderator emits 1 judging-note Turn ("The judge is reviewing evidence quality, logic, responsiveness, steelman fidelity, and clarity."). judgeAgent builds the JudgingInput, judge.js produces and validates the JudgeScorecard, then issueVerdict computes the Verdict per Section 5. The engine stores the scorecard and the verdict, emits 1 verdict Turn (speakerType judge, speakerLabel "Judge", kind verdict, text is headline plus reasoning), moves JUDGING to VERDICT_ISSUED, emits the SSE verdict event, then moves to COMPLETED and emits done.

Total turn count for a clean run with no steelman retries (exact, tests assert this): Setup 2, Opening 2 plus 1 divider (3), Steelman 2 steelman plus 2 feedback plus 1 divider (5), Rebuttal 2 plus 1 divider (3), Cross-Examination 8 plus 1 divider (9), Closing 2 plus 1 divider (3), Judging 1 note plus 1 verdict (2). Total: 27 turns. Each rejected steelman attempt adds exactly 2 turns (one steelman, one feedback) and does not change the attempt loop order.

### 4.4 Argument selection in mock mode

Implemented in engine/argumentSelector.js. All selection is deterministic given (fixture, seed, usedArgumentIds, transcript state). No Math.random anywhere in engine, agents, or data code. Where ordering variety is wanted, use hashOrder(key, seed): a stable string hash (FNV-1a over key plus seed) used only to rotate among equally eligible items, never to pick ineligible ones.

Functions:
- selectOpeningArguments(bank, personaId, seed) returns the persona opening Arguments sorted by strength descending, top 2. If strengths tie, lower fixture bank index wins. Opening selection ignores the seed except for the documented case in Section 9.4 where a persona has 3 opening arguments: the top 2 by strength are always chosen, so opening is fully fixed per fixture. The seed parameter exists for interface stability.
- selectRebuttalArguments(bank, personaId, opponentDeliveredTags, usedArgumentIds) returns 2 rebuttal Arguments: filter to phase rebuttal, persona match, id not in usedArgumentIds; score each candidate by (count of respondsToTags intersecting opponentDeliveredTags) times 10 plus strength; sort by score descending, then bank index ascending; take top 2. If fewer than 2 candidates have any tag intersection, fill remaining slots with the highest strength unused rebuttal arguments. This fallback must exist and fixtures must be authored so the primary rule already yields 2 intersecting arguments (Section 9.4); the fallback is a safety net, and a test asserts it is not exercised on shipped fixtures.
- selectClosingArgument(bank, personaId, usedArgumentIds) returns the single highest strength unused closing-seed Argument.
- selectCrossExamQuestions and selectCrossExamAnswer as specified in Section 4.3.5.
- selectSteelmanRestatement(bank, personaId, attemptNumber, priorEvaluation) as specified in Section 4.5.3.

Non-repetition rule: usedArgumentIds is maintained by the engine per session and passed to every selector call. No Argument id may appear in two different Turns in one session, except that closing citedArgumentIds and cross-answer citedArgumentIds may cite already delivered arguments of the same persona, because citation is not delivery. Tests assert delivery uniqueness.

### 4.5 The steelman gate (exact mechanics)

#### 4.5.1 Who accepts

The Steelman Checker (engine/steelmanChecker.js) is the sole acceptance authority, acting as the opponent proxy. The opponent debater agent does not vote. Rationale recorded for the builder: a separate opponent vote would add a second nondeterministic decision point in live mode and a redundant one in mock mode, since fixture restatements carry known coverage metadata. The transcript makes the proxy explicit: the checker feedback turn begins with the words "On behalf of" followed by the opponent label in both modes. Example first line pattern: "On behalf of Jonah Park (Negative): restatement accepted." The UI gate badge likewise labels the status as checker confirmed.

#### 4.5.2 Mock evaluation

Fixture restatement bank entries carry coveredClaimIdsDeclared (the opponent core claim ids that this restatement text genuinely covers, authored honestly per Section 9.4). evaluateSteelman in mock mode:
1. Takes the opponent persona coreClaimIds as the denominator set.
2. Intersects the restatement entry coveredClaimIdsDeclared with the denominator to get coveredClaimIds.
3. Reads distortionFlags from the restatement entry (fixture entries for a deliberately weak first attempt may carry one flag; polished entries carry none).
4. Computes coverage and accepted by the rule in Section 3.6.
5. Builds reason from templates: on acceptance, name the covered claim count and total; on rejection, name each missing claim by quoting its claim text from the opponent bank, and name any distortion flag in plain language using the mapping in moderatorTemplates.js (adds-claim: "adds a claim the opponent did not make", weakens-claim: "states the opposing claim more weakly than it was made", mocks-position: "uses dismissive framing", wrong-target: "restates a different position").

#### 4.5.3 Attempts, feedback, and retries

- Maximum attempts per debater: 3 (initial attempt plus 2 retries). MAX_STEELMAN_ATTEMPTS is a named constant in engine/steelmanChecker.js with value 3, imported by the engine and by tests. The builder must not hardcode 3 elsewhere.
- Attempt selection in mock mode: selectSteelmanRestatement returns the restatement bank entry for (personaId, attemptNumber). Fixture authoring rule (Section 9.4): for at least one persona in at least one shipped fixture, attempt 1 is designed to be rejected (coverage below 0.75) and attempt 2 to be accepted, so the demo visibly exercises rejection and retry. Other personas may be accepted on attempt 1. Entries beyond the attempts a persona needs are still required (3 entries per persona) so any retry path has content.
- On rejection: the engine stores the SteelmanAttempt, emits the steelman and feedback turns, sets steelmanStatus[persona].attempts to the attempt number, keeps accepted false, and stays in STEELMAN_ROUND with the same debater attempting again as the next step. Feedback given to the debater (mock: the evaluation missingClaimIds and reason; live: the same fields passed into the next generateSteelman context as ctx.feedback) must be specific. The next attempt must not repeat the identical restatementText of a prior attempt in the same session; the engine asserts this and aborts on violation in mock mode.
- On acceptance: the engine stores the attempt, emits both turns, sets accepted true, records the accepted attempt id on the session for judging input, and moves to the other debater or to gate resolution.
- Live mode: generateSteelman is called again with ctx.feedback set to the checker reason and missing claim summaries. The same 3 attempt cap and the same assertions apply.

#### 4.5.4 Gate resolution and escalation

The gate is resolved for a debater when either (a) an attempt is accepted, or (b) attempt 3 is rejected. In case (b), escalation occurs:
1. The engine sets steelmanStatus[persona].penalty to true and accepted stays false.
2. The moderator emits one additional narration Turn in the Steelman Round (kind narration, phase steelman) with template steelman-escalation, naming the debater and stating that rebuttal will proceed and the judge has been notified. This turn is the one exception to the turn count formula in Section 4.3.7: each escalation adds exactly 1 turn.
3. Judging input records steelmanPenalty true for that persona, and mock judging applies the deduction in Section 5.4; live judging input instructs the judge model that steelmanFidelity for that persona must be 3 or lower, and engine/judge.js clamps any returned steelmanFidelity above 3 down to 3 when penalty is true. This clamp is local code and applies in both modes if a scorecard is ever produced externally.

Transition guard STEELMAN_ROUND to REBUTTAL: canTransition returns true only when, for both personas, steelmanStatus[persona].accepted is true or steelmanStatus[persona].penalty is true, and attempts is between 1 and 3 inclusive.

Under no circumstance may a rebuttal Turn exist in a session transcript before both personas have a stored SteelmanAttempt with attemptNumber 1. Tests assert this ordering invariant directly on transcripts (Section 10.2).

## 5. Judging

### 5.1 Rubric (fixed criteria)

Display names, keys, and definitions. Keys are used in schemas; display names are used in UI and verdict reasoning.

1. evidenceQuality, display "Evidence Quality": Are claims supported by concrete, relevant evidence or clear examples, without invented sources.
2. logicalCoherence, display "Logic": Do the claims follow from the definitions and premises the debater itself set out, applied consistently.
3. responsiveness, display "Responsiveness": Did the debater answer the actual opposing arguments and cross-examination questions, rather than repeating its opening.
4. steelmanFidelity, display "Steelman Fidelity": How fairly and completely the debater restated the opposing position, per the accepted steelman record.
5. clarityPersuasiveness, display "Clarity and Persuasiveness": Is the case understandable, well ordered, and convincing to a neutral reader.

Each criterion is scored as an integer 0 to 10 per persona. 0 means absent, 5 means adequate, 10 means exemplary for a short debate. Half points are not allowed.

### 5.2 Weights and aggregation

Fixed weights (stored on every scorecard, defined once as RUBRIC_WEIGHTS in engine/judge.js):

- evidenceQuality: 0.25
- logicalCoherence: 0.25
- responsiveness: 0.20
- steelmanFidelity: 0.20
- clarityPersuasiveness: 0.10

weightedTotal for a persona equals the sum over criteria of score times weight, rounded to 2 decimals. Range 0 to 10. Aggregation is always computed by engine/judge.js from the criterion scores, in both modes. A scorecard arriving with a precomputed weightedTotal that disagrees with local computation by more than 0.01 is rejected and recomputed locally from the criterion scores.

### 5.3 Verdict decision

- margin equals the absolute difference of the two weightedTotals, rounded to 2 decimals.
- If margin is less than 0.30, outcome is tie, winnerPersonaId and loserPersonaId are null, winnerLabel is "Split decision".
- Otherwise outcome is win and the higher weightedTotal persona wins.
- headline, reasoning, and decisiveMoments: in mock mode they come from fixture verdict templates keyed by outcome and winner (Section 9.2), with score and criteria values substituted; the templates must reference the two criteria with the largest score gaps between the personas, selected by judge.js and passed to the template as variables, so the reasoning reflects the actual scorecard. In live mode the judge model drafts these fields and judge.js validates: headline length, reasoning sentence count (2 to 4), decisiveMoments count (2 to 3), and that reasoning mentions at least two criterion display names. One validation retry is allowed; a second failure falls back to a locally generated plain reasoning string built from the top two gap criteria and the steelman outcomes. The fallback string format is specified in judge.js comments per this plan: "{WinnerLabel} scored higher on {Criterion1} and {Criterion2}. The steelman round and cross-examination are reflected in the per-criterion scores." For a tie, winnerLabel is replaced by "Neither side".

### 5.4 Mock scoring (deterministic)

scoreDebate in mock mode computes each criterion score as follows, in this order:
1. Start from the persona scoreHints value for that criterion.
2. Steelman adjustment for steelmanFidelity only: if accepted on attempt 1, add 1 (cap 10); if accepted on attempt 2, add 0; if accepted on attempt 3, subtract 1 (floor 0); if penalty is true (never accepted), set steelmanFidelity to 2 regardless of hint and prior steps.
3. Responsiveness adjustment: add 1 (cap 10) to responsiveness for a persona if both of its cross-examination answers cite at least one of its own delivered arguments (citedArgumentIds non-empty on both answer turns); otherwise no change.
4. No other adjustments. Evidence, logic, and clarity scores equal their hints in mock mode. This limitation is deliberate and must be documented in the README: mock scores substantially reflect authored hints, adjusted only by protocol performance (steelman and citation behavior).

Notes per criterion in mock mode come from templates in data/fixtures/judgeNoteTemplates.js keyed by criterion and score band (high 8 to 10, mid 5 to 7, low 0 to 4), with the steelman note overridden by a specific template when penalty is true or acceptance took more than 1 attempt. judge.js selects the band from the final score.

### 5.5 Confidence calibration

Confidence is computed locally from margin only, by this fixed table (implemented as confidenceForMargin(margin, outcome) in engine/judge.js):

- outcome tie: confidence 0.50, label "Coin flip"
- margin 0.30 to 0.79: confidence 0.58, label "Lean"
- margin 0.80 to 1.49: confidence 0.68, label "Lean"
- margin 1.50 to 2.49: confidence 0.80, label "Clear"
- margin 2.50 or above: confidence 0.90, label "Strong"

Confidence never exceeds 0.90 in this system (the table is the cap; do not add a 0.95 tier) except that the Verdict schema range in Section 3.9 states 0.5 to 0.95 to allow a future tier without a schema change. The label for 0.58 and 0.68 is intentionally the same word with different numeric confidence. UI shows both the number as a percentage and the label.

Rationale to state in the README: confidence expresses score separation under this rubric, not a probability that the winning position is true.

### 5.6 Tie handling

On a tie: the Verdict Card shows "Split Decision" as the headline result, both weightedTotals, and the reasoning, which must name the criteria each side won. No coin flip, no judge preference, and no extra round is permitted. The debate ends at COMPLETED exactly as a win does. Fixture coverage: at least one shipped fixture, with its authored hints and the adjustments in Section 5.4, must not be a tie, and the test suite must include a synthetic scorecard unit test that produces a tie outcome (Section 10.3). Shipping a fixture that ends in a tie is allowed but not required; if the builder authors one, its expected outcome must be recorded in the fixture expectedOutcomes module (Section 9.2).

## 6. Mock vs Live Modes

### 6.1 Mode selection

Mode is a server level setting, not a per-request setting. config.mode comes from SETTLE_IT_MODE. Default is mock. Valid values: mock, live. Any other value is a startup error. Every DebateSession records the server mode at creation. The API exposes the mode in GET /api/config so the UI can disable the custom question form in mock mode.

### 6.2 Mock mode (default, the demo)

- createClient returns mockClient.js. Every interface method reads fixtures through the Fixture Loader and the selectors in Section 4.4.
- Zero network calls. The server must not fetch anything at startup or during a debate in mock mode. Tests may assert this by running the full suite with network disabled; the builder must not add telemetry or remote fonts.
- Zero API keys required. The server starts and completes debates with an empty environment except optional PORT.
- Determinism: same question id produces identical turns (excluding ids that embed the random session id, and timestamps), identical scorecard, and identical verdict outcome, headline, and confidence on every run. Session ids are generated with crypto.randomUUID and are the only nondeterministic identifier; turn text and scores must not depend on the session id or on timestamps.

### 6.3 Live mode (optional)

Environment variables (exact names; .env.example lists all of them with placeholder values and comments; no .env file is committed):

- SETTLE_IT_MODE: mock or live. Default mock.
- SETTLE_IT_LLM_PROVIDER: one of openai, anthropic. Required in live mode; startup error if missing or invalid in live mode; ignored in mock mode.
- SETTLE_IT_LLM_MODEL: model name string for the chosen provider. Required in live mode.
- OPENAI_API_KEY: required when provider is openai.
- ANTHROPIC_API_KEY: required when provider is anthropic.
- SETTLE_IT_STORE: memory or file. Default memory.
- PORT: server port. Default 5177.

liveClient.js uses global fetch against the provider chat completions style endpoint documented in code comments in that file, sends the phase prompt, and parses the response into the same shapes the mock client returns. Provider specifics (URLs, headers, request body fields) live only in liveClient.js. No other file may reference a provider URL or an API key variable.

Live mode failure behavior: a failed or unparsable LLM response is retried once per call with the same prompt plus a short format reminder suffix. A second failure throws, the engine aborts the session, and the client receives an error event. Partial transcripts remain readable via the API.

Custom questions (live only): POST /api/debates accepts a customQuestion object (Section 7.3). liveClient generates two personas (names, roleLabels Pro and Con, stances, stance summaries, core claims) from the question before the session leaves IDLE, via generatePersonas(questionText), an additional live-only client method that the mock client implements by throwing a named UnsupportedInMockMode error, which routes.js converts to the 400 error in Section 7.5. Generated personas have no fixture argument bank and no scoreHints; live judging therefore relies entirely on model scores, and the adjustments in Section 5.4 steps 2 and 3 still apply on top of model criterion scores for steelmanFidelity and responsiveness respectively, except step 2 starts from the model steelmanFidelity score instead of a hint. This composition must be implemented exactly: model scores first, then protocol adjustments, then local aggregation.

### 6.4 Interface parity rule

Mock and live clients must return objects that pass the same validators in llm/validate.js (one validator per interface method: validateArguments, validateSteelman, validateQuestions, validateAnswer, validateClosing, validateEvaluationInputs, validateScorecard). The engine calls validators on every client result in both modes. A validation failure is treated like a client failure (one retry in live mode; immediate abort in mock mode, where it indicates a fixture bug).

## 7. API Surface

Base: all API paths are under /api. All request and response bodies are JSON unless stated. All error responses use the shape in Section 7.5. The server is same-origin with the web app; no CORS headers are required, and the builder must not add permissive CORS.

### 7.1 GET /api/health

Request: no parameters.
Response 200: { "status": "ok", "mode": "mock", "version": "1.0.0" }

### 7.2 GET /api/config

Request: no parameters.
Response 200: { "mode": "mock", "customQuestionsEnabled": false, "maxSteelmanAttempts": 3 }
customQuestionsEnabled is true only when mode is live.

### 7.3 Debate creation and reading

POST /api/debates
Request body (fixture debate): { "questionId": "hot-dog-sandwich" }
Request body (live custom debate): { "customQuestion": { "title": "Should our team adopt a four day week?", "context": "A 12 person software team choosing a default schedule." } } Context is optional for custom questions; title is required, 10 to 200 characters.
Response 201: { "session": DebateSession, "question": Question }
Errors: 400 unknown questionId; 400 custom question in mock mode (code CUSTOM_REQUIRES_LIVE); 400 invalid body.
Behavior: creates the session in IDLE and immediately performs setup (Section 4.3.1) so the returned session has state OPENING and 2 stored turns. The debate does not auto-run; progression is driven by the stream endpoint (Section 7.4) or by POST step calls (Section 7.3.1). This separation lets a second viewer load the transcript without advancing the debate.

#### 7.3.1 POST /api/debates/:id/step

Request: empty body.
Response 200: SessionEvent without the SSE framing, where type is turn, state, verdict, or done matching what a stream subscriber would receive for that step. When the session is already COMPLETED, response 200: { "type": "done", "sessionId": id, "state": "COMPLETED" }.
Errors: 404 unknown session; 409 session ABORTED (code SESSION_ABORTED).
Purpose: polling clients and tests. The web app uses streaming, but step plus transcript polling must be sufficient to complete a full debate (integration tests use this path).

GET /api/debates/:id
Response 200: { "session": DebateSession, "question": Question, "personas": Persona[] }
Errors: 404 unknown session.

GET /api/debates/:id/transcript
Response 200: { "sessionId": id, "state": string, "turns": Turn[] }
Returns all stored turns in seq order. Safe to call at any time, including after completion.

GET /api/debates/:id/verdict
Response 200: { "verdict": Verdict, "scorecard": JudgeScorecard }
Errors: 404 unknown session; 409 verdict not ready (code VERDICT_NOT_READY) when state is not COMPLETED.

GET /api/questions
Response 200: { "questions": [ { "id": string, "title": string, "category": string, "context": string, "personas": [ { "displayName": string, "roleLabel": string, "stance": string } ] } ] }
In live mode the list is the same fixtures; custom questions are created per debate, not listed.

GET /api/questions/:id
Response 200: { "question": Question, "personas": Persona[] } (personas without scoreHints; scoreHints must be stripped by the route so authored scoring hints are not shown in the UI).
Errors: 404 unknown question.

### 7.4 Streaming design (primary live path)

GET /api/debates/:id/stream
Response: content type text/event-stream. Behavior:
1. On connect, the server replays all already stored turns as turn events in seq order, then a state event with the current state and steelmanStatus. This makes refresh and late join safe.
2. If the session state is IDLE or any non-terminal state and no run is in progress for this session, connecting starts the run loop for that session: the server calls engine step repeatedly with a pacing delay of 700 milliseconds between steps (constant STREAM_STEP_DELAY_MS in server/sse.js), broadcasting each SessionEvent to all subscribers of that session. If a run is already in progress, the new connection only subscribes.
3. Event framing: each message is "event: {type}\ndata: {JSON SessionEvent}\n\n". Heartbeats are comment lines ": heartbeat\n\n" every 15 seconds and are not SessionEvents.
4. On verdict, the server sends the verdict event, then a done event, then ends the response after a 250 millisecond grace period. The session state is COMPLETED.
5. On abort, the server sends an error event with the error shape in the data field, then ends the response.
6. Client disconnect never aborts the debate. The run loop continues until completion or abort; remaining events are stored and replayable. The run loop is owned by the engine registry in server/index.js, not by any single connection.

Polling alternative (must also work): a client may loop POST /api/debates/:id/step followed by GET transcript until the step response type is done. The UI does not use polling in normal operation; this path exists for tests and for environments where SSE is blocked. The README documents both.

### 7.5 Error shape

All API errors: { "error": { "code": string, "message": string } } with an appropriate HTTP status. Codes used by this plan: NOT_FOUND, INVALID_BODY, UNKNOWN_QUESTION, CUSTOM_REQUIRES_LIVE, SESSION_ABORTED, VERDICT_NOT_READY, INTERNAL. Messages are human readable and must not contain stack traces or file paths.

### 7.6 Static routes

GET / serves public/index.html. GET /{path} serves files under public/ when the path resolves inside public/ and the file exists; otherwise, for paths starting with /api, return the 404 JSON error; for other unknown paths, return public/index.html only when the request accepts HTML (single page app fallback for the hash router is not strictly needed because routing is hash based, but the fallback keeps deep links to / working simply). Hash routes (Section 8.2) mean the server never receives view paths.

## 8. Web App Structure

### 8.1 Technology rules

Plain HTML, CSS, and JavaScript in public/. Native ES modules, relative imports only. No framework, no bundler, no external fonts or scripts. System font stack only. All API access goes through public/lib/api.js, which wraps fetch and EventSource. No other module may call fetch or EventSource directly.

### 8.2 Routes (hash based)

- #/ : Question Picker view.
- #/debate/{sessionId} : Live Debate Room view.
- #/verdict/{sessionId} : Verdict view.
public/router.js parses location.hash on load and on hashchange, destroys the previous view (closing any EventSource), and mounts the next. Unknown hashes redirect to #/.

### 8.3 Views

#### 8.3.1 Question Picker (public/views/questionPicker.js)

Elements:
- Header: product name "Settle It", one line tagline "Bring a question. Watch it argued fairly.", and a mode badge showing "Demo mode: scripted panels" in mock mode or "Live mode" in live mode, from GET /api/config.
- Question cards: one card per fixture from GET /api/questions, showing category label, title, context, and both persona chips (roleLabel plus stance). A "Start debate" button per card. Clicking it calls POST /api/debates, then routes to #/debate/{sessionId}. Double clicks are disabled while the request is in flight.
- Custom question panel: a title input, an optional context textarea, and a submit button. In mock mode the panel is visible, inputs are disabled, and an explanatory note reads "Custom questions need live mode. This demo runs three scripted debates end to end." In live mode it is enabled, validates title length 10 to 200, creates a custom debate, and routes to the debate room.
- Footer note: "Verdicts reflect the judging rubric, not ground truth."

#### 8.3.2 Live Debate Room (public/views/debateRoom.js)

Layout: two column on wide screens (transcript main column, sidebar), single column stacked on narrow screens.
- Header row: question title, context in smaller text, and a "Back to questions" link.
- PhaseIndicator (Section 8.4) pinned at the top of the transcript column.
- Persona header cards: one per debater, showing displayName, roleLabel, stance, and a SteelmanGateBadge (Section 8.4).
- TranscriptFeed (Section 8.5).
- Sidebar: Scorecard placeholder panel. Before judging it shows the five criterion display names with a short definition each and the text "Scores appear with the verdict." During JUDGING it shows "Judging in progress." After the verdict event it shows the per-persona weightedTotals and a "View verdict" button routing to #/verdict/{sessionId}.
- Connection handling: on mount, the view loads session, question, personas, and transcript, renders existing turns, then opens the SSE stream. On stream error, it shows a non-blocking banner "Live connection interrupted. Reconnecting from the transcript." and falls back to polling the transcript every 1500 milliseconds until state is COMPLETED, then renders the verdict button. On done, it closes the stream and shows the verdict button prominently at the end of the transcript as well as in the sidebar.
- The debate auto-starts on first stream connection per Section 7.4. There is no manual start button. A "How the steelman rule works" collapsible note under the phase indicator explains the gate in two sentences for first time viewers.

#### 8.3.3 Verdict View (public/views/verdictView.js)

- Loads GET /api/debates/:id/verdict and the session, question, and personas.
- Renders the VerdictCard (Section 8.6) at the top, the full JudgeScorecard table below it (rows are criteria with display name and weight, columns are the two personas, cells are scores, with the notes for each cell shown under the table grouped by persona and criterion), decisive moments as a list, and a collapsed full transcript below (reusing TranscriptFeed in read-only mode with a toggle).
- Actions: "Share verdict" tools (Section 8.6), "Back to debate" link, "New debate" link to #/.
- If the verdict is not ready (409), the view shows "This debate has not finished yet." with a link to the debate room. It must not poll aggressively; one retry button is provided.

### 8.4 Components (public/components/)

- phaseIndicator.js: renders 6 steps in order: Opening, Steelman, Rebuttal, Cross-Examination, Closing, Judging. Input: current phase string from session state or the latest turn. Mapping from states to steps: OPENING to step 1, STEELMAN_ROUND to step 2, REBUTTAL to step 3, CROSS_EXAMINATION to step 4, CLOSING to step 5, JUDGING and VERDICT_ISSUED and COMPLETED to step 6. Completed steps get a check mark character, the current step is highlighted, future steps are muted. After COMPLETED, a seventh visual state shows a "Verdict" label chip next to the indicator (not a seventh step).
- personaCard.js: renders one persona header card. Props: persona, steelmanStatus entry.
- steelmanGateBadge.js: renders the gate status inside a persona card. States: "Steelman: not attempted" (muted), "Steelman: attempt {n} in review" (transient, only while a feedback turn has not yet arrived; in practice driven by the latest turn kind), "Steelman: accepted" (positive), "Steelman: attempt {n} rejected, retrying" (warning), "Steelman: not accepted, penalty applied" (negative). Driven solely by steelmanStatus plus the latest steelman feedback turn. The badge text must never claim opponent approval wording beyond "checker confirmed" (add a small caption "Confirmed by the Steelman Checker on behalf of the opponent" under the badge when accepted).
- turnBubble.js: renders one Turn. Variants by kind: moderator narration and phase dividers are centered, full width, visually quiet; debater turns are aligned left for Debater A and right for Debater B on wide screens (stacked with a colored left border on narrow screens), with speaker label, phase label, and text; checker feedback turns have a distinct border and a small "Steelman Checker" label, with accepted or rejected shown as a text chip (never color alone); cross-question turns show a "Question for {targetLabel}" caption; the verdict turn links to the verdict view.
- transcriptFeed.js: owns the ordered turn list element, appendTurn(turn) with deduplication by turn id and seq ordering enforcement (out of order arrivals are inserted by seq, not appended blindly), phase divider rendering via turnBubble, and auto-scroll behavior: scroll to bottom on a new turn only if the user is already within 120 pixels of the bottom; otherwise show a "New turns below" pill button that scrolls on click.
- scorecardTable.js: renders the JudgeScorecard as described in Section 8.3.3. Also used in compact mode in the debate room sidebar (weightedTotals only).
- verdictCard.js: renders the shareable card DOM (Section 8.6).
- shareTools.js: copy link, copy summary text, and download PNG actions (Section 8.6).

### 8.5 Transcript rendering rules

- Turns render strictly in seq order. Phase divider turns render as labeled separators with the phase display name.
- Argument structure is available but display uses Turn.text only. No client side reassembly of arguments.
- Steelman turns show a small line under the text: "Covers: {covered claim short labels}" is not available from Turn data alone, so the UI instead shows the checker feedback turn immediately following, which carries coverage information in its text. The builder must not invent extra API fields for this; the paired feedback turn is the coverage display.
- Long debates: the feed renders all turns; fixture debates are 27 to 31 turns, so no virtualization is needed or allowed.
- Accessibility basics: the feed has aria-live polite so new turns are announced; badges and chips always include text, never color alone; all buttons are real button elements.

### 8.6 Shareable verdict card mechanism

The verdict card is a designed DOM node rendered by verdictCard.js with id verdict-card. Contents (exact): product name "Settle It", question title, outcome line (winner label plus "wins" or "Split decision"), both weightedTotals with persona labels, margin and confidence shown as "Confidence {percent} ({label})", headline, the top 2 criteria gaps as two short lines ("Evidence Quality: 8 to 6" format, display name plus winner score plus loser score, ordered by gap size), and the share path text at the bottom.

Share actions in shareTools.js:
1. Copy link: copies the absolute URL of the verdict view (origin plus /#/verdict/{sessionId}) to the clipboard using navigator.clipboard when available, with a textarea fallback. The link works for anyone running the same local server with the session still in its store; the UI caption states honestly "Link works while this local demo server is running and the debate is in its history." No hosted sharing is promised.
2. Copy summary: copies a plain text summary built from Verdict fields: question, outcome, scores, headline, reasoning.
3. Download PNG: draws the card to a canvas manually in shareTools.js (no libraries): fixed canvas size 1200 by 630, background and text drawn from the same Verdict and scorecard data (not a screenshot of the DOM, so the output is deterministic), then triggers a download named settle-it-verdict-{sessionId}.png. Text layout constants (margins, font sizes, line wrap by character count) are defined at the top of shareTools.js. The PNG is the durable share artifact for a local demo; the card DOM and the PNG must show the same fields.

## 9. Demo Fixtures

### 9.1 The three fixture questions

Fixture 1 (playful): id hot-dog-sandwich, title "Is a hot dog a sandwich?", category playful. Personas: Mira Chen, Affirmative, "Yes, a hot dog is a sandwich." Jonah Park, Negative, "No, a hot dog is its own category, not a sandwich." Seed 11.

Fixture 2 (serious, career): id sf-job-vs-nyc, title "Take the SF job offer or stay in NYC?", category career. Context: "A new graduate holds a San Francisco offer with higher pay at a smaller company, and a New York offer with a stronger brand name, an existing network, and lower pay. Both are in the same field." Personas: Priya Nair, Option A, "Take the SF offer: maximize pay, scope, and growth while early in a career." Daniel Brooks, Option B, "Stay in NYC: protect network, brand, and optionality while early in a career." Seed 23. Fixture arguments must stay framed around this stated context, must not invent specific real employers, salaries beyond the stated "higher pay" framing, or personal facts about any real person.

Fixture 3 (serious, policy): id remote-work-default, title "Should remote work be the default for knowledge workers?", category policy. Context: "A company that can do most work online is choosing its default: remote first, or office first with remote exceptions." Personas: Sofia Marino, Pro, "Yes, remote should be the default, with offices as a tool." Tom Okafor, Con, "No, office first should be the default, with remote as an earned flexibility." Seed 37.

### 9.2 Argument bank structure (per fixture file)

Each fixture is one JS module in data/fixtures/ exporting a single object with this exact shape:

```js
{
  question: Question,
  personas: [Persona, Persona],
  arguments: Argument[],
  steelmanRestatements: [
    {
      id: string,
      personaId: string,
      opponentPersonaId: string,
      attemptNumber: 1,
      text: string,
      coveredClaimIdsDeclared: [string],
      distortionFlags: []
    }
  ],
  crossExamQuestions: [CrossExamQuestion],
  crossExamAnswers: [
    {
      questionId: string,
      personaId: string,
      text: string,
      citedArgumentIds: [string],
      concedes: string or null
    }
  ],
  closings: [
    {
      personaId: string,
      argumentId: string,
      opponentStrongestPoint: string,
      whyWeStillHold: string
    }
  ],
  verdictTemplates: {
    winA: { headline: string, reasoning: string, decisiveMoments: [string, string] },
    winB: { headline: string, reasoning: string, decisiveMoments: [string, string] },
    tie: { headline: string, reasoning: string, decisiveMoments: [string, string] }
  }
}
```

Notes:
- Argument.phase values in the bank: opening, rebuttal, closing-seed. Cross-examination answers are not Arguments; they live in crossExamAnswers and cite Arguments.
- verdictTemplates reasoning strings may contain the placeholders {criterion1} and {criterion2}, which judge.js replaces with the display names of the two largest gap criteria, and {winnerLabel} and {loserLabel}. No other placeholders are supported.
- moderatorTemplates.js and judgeNoteTemplates.js are shared across fixtures, not per fixture.
- expectedOutcomes.js exports, per fixture id, the expected outcome, expected winnerPersonaId (or null), expected weightedTotals, and expected turn count for a clean run. Tests compare live runs against it. The builder computes these by running the finished mock engine once the fixture is authored, then records the values; any later fixture edit that changes them must update expectedOutcomes.js in the same change.

### 9.3 Id and naming conventions for fixtures

Argument id pattern: {fixturePrefix}-{personaKey}-{phaseKey}-{n}, for example hd-y-open-1, hd-n-reb-2, sf-a-open-1, sf-b-reb-1, rw-p-cls-1. Fixture prefixes: hd for hot-dog-sandwich, sf for sf-job-vs-nyc, rw for remote-work-default. Persona keys: y and n for fixture 1, a and b for fixture 2, p and c for fixture 3. Phase keys: open, reb, cls. CrossExamQuestion id pattern: cx-{fixturePrefix}-{personaKey}-{n}. Steelman restatement id pattern: st-{fixturePrefix}-{personaKey}-{attemptNumber}.

### 9.4 Fixture completeness and authoring rules

The Fixture Loader validates every fixture at startup in mock mode and fails startup on any violation. Per persona, per fixture, required minimums:
- Opening arguments: exactly 3 in the bank (2 are delivered), each with distinct tags, at least 2 distinct tags across the 3.
- Core claims: coreClaimIds lists exactly 2 argument ids, both belonging to that persona, both with phase opening.
- Rebuttal arguments: exactly 3 in the bank (2 are delivered), and at least 2 of them have respondsToTags intersecting the opponent opening tags.
- Closing: exactly 1 closings entry and its argumentId references a closing-seed Argument of that persona.
- Steelman restatements: exactly 3 entries, one per attemptNumber 1, 2, 3, each restating the opponent position (opponentPersonaId is the other persona).
- Steelman design requirement: across the 3 fixtures, at least 2 personas have an attempt 1 entry whose coveredClaimIdsDeclared covers fewer than 75 percent of the opponent coreClaimIds (so rejection and retry are visible in the demo without hunting), and every persona has an attempt 2 entry with full coverage and no distortion flags (so every fixture can pass the gate by attempt 2 at the latest). Attempt 3 entries also have full coverage and no distortion flags.
- Cross-examination questions: exactly 4 per asker persona in the bank (2 are delivered), each with at least 1 targetTag intersecting delivered opponent content per the selector rules.
- Cross-examination answers: exactly 1 entry per question in the opposing persona bank, keyed by questionId, with text of 2 to 4 sentences. (Answers live on the target persona: the answers array in the fixture is flat, and each entry personaId is the answerer.)
- Rebuttal first sentence rule: the claim text of each delivered rebuttal candidate does not carry the acknowledgement sentence; instead, phaseHandlers rendering for mock rebuttal turns prefixes the turn text with the acknowledgement sentence stored as the first steelman-adjacent field: each rebuttal Argument evidence field must not be used for this. To keep the schema in Section 3.3 unchanged, the acknowledgement sentence is the concedes field of the rebuttal Argument when present, rendered first when the engine builds rebuttal turn text as: acknowledgement (from the first delivered rebuttal argument concedes value, required non-null for at least the first rebuttal argument of each persona) followed by the two arguments claim and evidence blocks. Fixture validation requires: for each persona, at least 1 rebuttal argument has a non-null concedes value written as an acknowledgement of the steelmanned point.
- No invented sources: evidence and answer text must not name specific studies, surveys, percentages, or quotations. General references to definitions, common practice, and the fixture context are allowed. This rule also applies to verdict templates and judge notes.
- Length discipline: claim 1 sentence; evidence 1 to 3 sentences; restatement 2 to 3 sentences; closing parts 1 sentence each.
- Score hints: each persona scoreHints has all 5 criteria as integers 0 to 10. Author hints so that, after Section 5.4 adjustments, the three fixtures produce three verdicts with at least two different winners by persona position (not always Debater A) and at least one fixture with margin in the Lean band and at least one in the Clear or Strong band. Record the resulting expectations in expectedOutcomes.js.

### 9.5 Fixture content guidance (what good banks contain)

(This subsection guides authoring quality; the enforceable rules are in Section 9.4.)

- Opening arguments should disagree about something real: for fixture 1, definition versus usage; for fixture 2, growth and pay versus network and optionality; for fixture 3, autonomy and hiring reach versus mentorship, coordination, and culture.
- Each persona strongest argument (highest strength) should be the one the opponent steelman must cover via coreClaimIds. Core claims are the 2 opening arguments with the highest strength values for that persona; the builder must set coreClaimIds accordingly.
- Rebuttal arguments should name the opposing idea they answer through respondsToTags, not repeat opening claims with stronger adjectives.
- Cross-examination questions should press a genuine weak point: a definition edge case (fixture 1), a reversibility or cost point (fixture 2), an early career or coordination point (fixture 3). Answers should concede narrowly where honest (concedes field) and then hold the line.
- Tone: good faith throughout. No debater mocks the other position. The steelman distortion flag mocks-position exists so tests can cover it with a synthetic entry, not because shipped fixtures use mockery in delivered debate text. A deliberately weak attempt 1 restatement should fail by omission (missing a core claim), not by mockery, in shipped fixtures.

## 10. Eval and Testing Plan

Test runner: Node built-in test runner (node --test) with node:assert. No test dependencies. Tests live in tests/ and run with: node --test tests/
All tests run in mock mode with the file store disabled unless a test names the store explicitly.

### 10.1 What is tested, in principle

Three layers: unit tests for pure functions (state machine, selectors, checker math, judge math), integration tests that run full fixture debates through the engine and through the HTTP API step path, and consistency tests that re-run fixtures and compare against expectedOutcomes.js.

### 10.2 Protocol compliance tests

P1. Phase order: a full fixture run produces turns whose phase sequence is non-decreasing in the canonical order (setup, opening, steelman, rebuttal, cross-exam, closing, judging, verdict) and contains at least one turn of each phase. File: tests/protocol.test.js.
P2. State machine table: canTransition accepts exactly the transitions in Section 4.2 and rejects a sample of illegal ones, including OPENING to REBUTTAL, STEELMAN_ROUND to CLOSING, and any backward transition. File: tests/stateMachine.test.js.
P3. Gate enforcement (engine): in every fixture run, the first rebuttal turn seq is greater than the seq of an accepted steelman feedback turn for both personas, or, for a persona with penalty true, greater than that persona escalation narration turn. Assert directly on stored turns.
P4. Gate enforcement (handler): construct a session with steelmanStatus manipulated so neither accepted nor penalty holds for one persona, call the rebuttal handler entry assertion path, expect ProtocolError. (The builder exposes the assertion as assertGateResolved(session) in phaseHandlers.js for this test.)
P5. No rebuttal before any steelman: in every fixture transcript, no turn of kind rebuttal appears before the first steelman turn of each persona.
P6. Retry cap: a synthetic bank where all 3 restatements fail coverage produces exactly 3 SteelmanAttempts for that persona, penalty true, exactly 1 escalation narration turn, and the debate still completes with steelmanFidelity clamped per Section 5.4. File: tests/steelman.test.js, using a test-only fixture registered through the Fixture Loader test hook (fixtures/index.js exports registerFixtureForTest(fixture) used only when NODE_ENV is test).
P7. Retry success path: the shipped fixture persona designed to fail attempt 1 has exactly 2 attempts, the second accepted, and no escalation turn.
P8. Turn counts: clean fixture runs match expectedOutcomes.js turn counts, which follow the formula in Section 4.3.7 plus 2 turns per rejected attempt and 1 per escalation.
P9. Delivery uniqueness: no Argument id is delivered twice in one transcript (citations excluded per Section 4.4).
P10. Cross-examination shape: exactly 4 cross-question turns and 4 cross-answer turns, alternating, in the order of Section 4.3.5, each answer immediately following its question in seq.

### 10.3 Judge consistency checks

J1. Aggregation math: unit tests for weightedTotal computation, rounding, and the rejection of a mismatched precomputed total. File: tests/judge.test.js.
J2. Confidence table: unit tests for every row of Section 5.5, including boundary margins 0.29 (tie path handled by outcome logic), 0.30, 0.79, 0.80, 1.49, 1.50, 2.49, 2.50.
J3. Tie outcome: synthetic scorecard inputs with margin below 0.30 produce outcome tie, null winner, confidence 0.50, label "Coin flip".
J4. Scorecard validation: missing criterion, non-integer score, out of range score, and missing note each cause rejection.
J5. Penalty clamp: with penalty true, steelmanFidelity ends at 2 in mock scoring regardless of hint, and a live style scorecard passed through the clamp helper returns steelmanFidelity no higher than 3 before local recomputation rules apply (test the clamp helper applySteelmanPenaltyClamp(scorecardDraft, session) directly).
J6. Fixture determinism: run each shipped fixture twice through the engine in the same process and once in a fresh process; assert deep equality of turn texts, scorecards, and verdicts excluding session ids and timestamps.
J7. Expected outcomes: each shipped fixture run matches expectedOutcomes.js (outcome, winner, both weightedTotals, confidence, confidenceLabel).
J8. Reasoning validity: every fixture verdict reasoning contains at least two criterion display names, headline length is within the limit, and decisiveMoments has 2 or 3 entries.

### 10.4 Honest limits of fixture evals

Fixture evals can prove: the protocol is enforced by code, the steelman gate cannot be bypassed on the tested paths, selection is deterministic and non-repetitive, judging math and calibration are implemented as specified, the API and streaming contract hold, and the shipped demo debates are coherent as authored.

Fixture evals cannot prove: that a live LLM will steelman fairly, rebut responsively, or score sensibly on new questions; that debate quality generalizes beyond the three authored topics; that scores correspond to any external notion of argument quality; or that confidence values are probabilities of correctness. Mock scores largely reflect authored scoreHints (Section 5.4), so a fixture verdict is evidence that the pipeline works, not that the winning position is right. The README must carry this paragraph in substance. Live mode quality would need human rated sample debates, which are out of scope for this plan and must not be claimed.

### 10.5 Full test list (unit and integration)

Unit tests:
- U1 stateMachine: transition table accept and reject cases (P2).
- U2 argumentSelector: opening top 2 by strength; rebuttal tag intersection ranking; fallback fill path on a synthetic bank; closing selection; no-repeat given usedArgumentIds.
- U3 steelmanChecker: coverage computation (full, partial at 0.5, boundary at 0.75 accepted, 0.74 rejected), each distortion flag forces rejection, reason strings name missing claims.
- U4 judge: weighted totals, rounding, tie rule, confidence table (J1, J2, J3).
- U5 judge validation: invalid scorecards rejected (J4).
- U6 validators (llm/validate.js): each validator accepts a known good mock output and rejects a malformed one (missing field, wrong type).
- U7 transcriptStore memory implementation: seq assignment with no gaps, append-only behavior, session round trip.
- U8 fixtures validation: a deliberately incomplete fixture fails validation with the expected rule name; shipped fixtures pass.
- U9 hashOrder determinism: same inputs produce the same ordering across calls.

Integration tests:
- I1 HTTP flow: POST /api/debates with a fixture id, then repeated POST step until done, then GET transcript and GET verdict; assert state COMPLETED, turn count matches expectation, verdict matches expectedOutcomes.js.
- I2 HTTP errors: unknown question id returns 400 UNKNOWN_QUESTION; custom question in mock mode returns 400 CUSTOM_REQUIRES_LIVE; verdict before completion returns 409 VERDICT_NOT_READY; unknown session returns 404 NOT_FOUND.
- I3 SSE flow: connect to the stream for a fresh session, collect events until done, assert event order (replay turns, then live turn events in seq order, verdict event before done), and assert the collected turns equal the transcript endpoint result.
- I4 Refresh safety: start a stream, disconnect mid-debate, reconnect, assert replay plus continued events produce the complete transcript with no duplicate turn ids.
- I5 Questions API: list returns 3 fixtures with persona chips and no scoreHints anywhere in the payload (assert by recursive key scan).
- I6 Static serving: GET / returns the app HTML; a path traversal attempt returns 404 or 400 and never serves a file outside public/.
- I7 Protocol invariants on all fixtures (P1, P3, P5, P9, P10 run against the API produced transcripts, not only engine runs).
- I8 Store file mode: with SETTLE_IT_STORE=file in a temp directory, complete a debate via the engine, create a fresh store instance on the same directory, and read back the session and verdict.

Manual checks (builder performs and records in the Build Log):
- M1 Visual: run the server, complete one debate in the browser, confirm phase indicator advances, gate badges change on rejection and acceptance, and auto-scroll behaves.
- M2 Verdict card PNG: download the PNG for one verdict and confirm all card fields are present and legible.
- M3 Narrow viewport: confirm the debate room stacks and remains readable at 390 pixel width.

## 11. File Layout

Project root is the settle-it folder. One line per file. The builder creates exactly these files (plus the data/sessions/ directory at runtime only when the file store is enabled).

```
settle-it/
  PLAN.md - this plan (copied in by the planner, not written by the builder)
  README.md - run instructions, mode and env documentation, judging honesty note from Sections 5.5 and 10.4
  package.json - name, version, start script (node server/index.js), test script (node --test tests/), engines node 18+, zero dependencies
  .env.example - every variable from Section 6.3 with placeholder values and comments
  server/index.js - entry point: loads config, validates fixtures in mock mode, builds engine and store, starts httpServer
  server/config.js - reads and validates environment variables once, exports the frozen config object
  server/httpServer.js - Node http server: static file serving with traversal protection, routing dispatch, JSON body parsing
  server/routes.js - all /api route handlers from Section 7, error shaping, scoreHints stripping
  server/sse.js - SSE subscriber registry, replay, run loop ownership support, heartbeat, pacing constant
  engine/debateEngine.js - DebateSession lifecycle, step loop, turn emission, registry of sessions and in-progress runs
  engine/stateMachine.js - states, TRANSITIONS table, canTransition, assertTransition, ProtocolError
  engine/phaseHandlers.js - one handler per phase per Section 4.3, plus assertGateResolved
  engine/argumentSelector.js - all mock selection functions from Section 4.4, plus hashOrder
  engine/steelmanChecker.js - evaluateSteelman, acceptance rule, MAX_STEELMAN_ATTEMPTS constant, reason building
  engine/judge.js - RUBRIC_WEIGHTS, scoreDebate, aggregation, confidenceForMargin, issueVerdict, penalty clamp helper
  agents/debaterAgent.js - Debater Agent: all produce functions from Section 2.3.2, turn text rendering from Arguments
  agents/moderatorAgent.js - narrationFor using moderator templates, no LLM access
  agents/judgeAgent.js - buildJudgingInput from session, transcript, steelman records, and penalty flags
  llm/llmClient.js - client interface documentation and createClient factory
  llm/mockClient.js - deterministic fixture backed implementation of every interface method
  llm/liveClient.js - provider fetch implementation for live mode, persona generation for custom questions, one retry rule
  llm/validate.js - one output validator per interface method, used in both modes
  data/transcriptStore.js - store interface definition and factory selecting memory or file implementation from config
  data/storeMemory.js - in-memory Map implementation of the store interface
  data/storeFile.js - JSON file per session implementation under data/sessions/
  data/fixtures/index.js - Fixture Loader: listQuestions, getQuestion, validation of Section 9.4, registerFixtureForTest test hook
  data/fixtures/hotDogSandwich.js - fixture 1 module in the Section 9.2 shape
  data/fixtures/sfVsNycJob.js - fixture 2 module in the Section 9.2 shape
  data/fixtures/remoteWorkDefault.js - fixture 3 module in the Section 9.2 shape
  data/fixtures/moderatorTemplates.js - debate-start, phase divider, steelman feedback helper, and escalation templates with the distortion flag wording map
  data/fixtures/judgeNoteTemplates.js - per criterion note templates by score band, plus steelman specific overrides
  data/fixtures/expectedOutcomes.js - per fixture expected outcome, winner, weightedTotals, confidence, and turn count for tests
  public/index.html - app shell: mount point, module script tags, no external resources
  public/styles.css - all styling, including verdict card layout used as the visual reference for the PNG
  public/app.js - boots the router and renders the persistent header
  public/router.js - hash router for the three views, view teardown including EventSource cleanup
  public/lib/api.js - the only module allowed to call fetch or EventSource: REST helpers and stream subscription
  public/views/questionPicker.js - Question Picker view per Section 8.3.1
  public/views/debateRoom.js - Live Debate Room view per Section 8.3.2, including polling fallback
  public/views/verdictView.js - Verdict view per Section 8.3.3
  public/components/phaseIndicator.js - six step phase indicator per Section 8.4
  public/components/personaCard.js - persona header card including the gate badge slot
  public/components/steelmanGateBadge.js - gate status badge with checker confirmation caption
  public/components/turnBubble.js - renderer for every Turn kind with its variants
  public/components/transcriptFeed.js - ordered feed, deduplication, auto-scroll, new turns pill
  public/components/scorecardTable.js - full and compact scorecard rendering
  public/components/verdictCard.js - shareable verdict card DOM per Section 8.6
  public/components/shareTools.js - copy link, copy summary, and manual canvas PNG download
  tests/stateMachine.test.js - U1 and P2
  tests/argumentSelector.test.js - U2 and U9
  tests/steelman.test.js - U3, P6, and P7
  tests/judge.test.js - U4, U5, J1 to J5
  tests/fixtures.test.js - U8 and fixture completeness assertions
  tests/validate.test.js - U6
  tests/store.test.js - U7 and I8
  tests/protocol.test.js - P1, P3, P5, P8, P9, P10 against engine runs, plus J6 and J7 determinism and outcome checks
  tests/api.test.js - I1, I2, I5, I6, and I7
  tests/sse.test.js - I3 and I4
```

## 12. Build Order

Milestones are in dependency order. A milestone is done only when its listed tests pass. The builder records completion in the Build Log (Section 14).

M1. Skeleton and config. Files: package.json, .env.example, server/config.js, server/index.js with a stub server, server/httpServer.js static serving, public/index.html, public/styles.css base, public/app.js, public/router.js with placeholder views. Done when: node server/index.js serves the shell on port 5177 and GET /api/health returns the Section 7.1 shape.

M2. Data model and fixtures. Files: data/fixtures modules for all three fixtures, moderatorTemplates.js, judgeNoteTemplates.js, fixtures/index.js with full Section 9.4 validation. Done when: the server in mock mode validates all fixtures at startup, U8 passes, and GET /api/questions returns the specified payload with no scoreHints (route may be added here ahead of M5).

M3. Engine core. Files: engine/stateMachine.js, engine/argumentSelector.js, engine/steelmanChecker.js, data/transcriptStore.js, data/storeMemory.js, data/storeFile.js, llm/llmClient.js, llm/mockClient.js, llm/validate.js, agents/debaterAgent.js, agents/moderatorAgent.js. Done when: U1, U2, U3, U6, U7, U9 pass and a scripted engine run (temporary test) reaches CROSS_EXAMINATION with the gate enforced (P3, P5 hold for the partial run).

M4. Judging and full debates. Files: engine/judge.js, agents/judgeAgent.js, engine/phaseHandlers.js completed, engine/debateEngine.js completed. Then compute and record data/fixtures/expectedOutcomes.js from real runs. Done when: all three fixtures run to COMPLETED through the engine, and tests/protocol.test.js and tests/judge.test.js pass in full (P1 to P10, J1 to J8).

M5. API and streaming. Files: server/routes.js, server/sse.js. Done when: tests/api.test.js and tests/sse.test.js pass (I1 to I7), including refresh safety and the polling step path.

M6. Web app. Files: public/lib/api.js, all views, all components. Done when: manual checks M1 and M3 pass, a full debate can be watched end to end in the browser in mock mode with no console errors, and the verdict view renders the scorecard table and decisive moments.

M7. Share card and polish. Files: public/components/verdictCard.js, public/components/shareTools.js, README.md. Done when: manual check M2 passes, copy link and copy summary work, and the README documents the one command run, both modes, every environment variable, the rubric, the confidence meaning, and the Section 10.4 honesty note.

M8 (optional, after M7 only). Live mode completion. Files: llm/liveClient.js full implementation. Done when: with SETTLE_IT_MODE=live and valid keys, one fixture question and one custom question each complete a debate, invalid scorecards from the model are retried once per Section 6.3, and all mock mode tests still pass unchanged. Live mode must never be required for M1 to M7 acceptance.

## 13. Risks and Mitigations

R1 (biggest risk). Shallow or repetitive debate. Fixture debates are assembled from small banks; if arguments restate the same point with new wording, rebuttals do not engage the opponent, or every debate follows an identical rhetorical shape, the demo will feel scripted in the bad sense and the core concept fails on first viewing.
Mitigations, all mandatory:
- Engagement is structural, not hoped for: rebuttal selection requires tag intersection with delivered opponent arguments (Section 4.4), core claims force steelmans to cover the opponent strongest points (Section 9.5), and cross-examination questions target delivered arguments by id or tag (Section 4.3.5).
- Anti-repetition is enforced: delivery uniqueness (P9), three opening and three rebuttal candidates per persona with only two delivered, and four cross-examination candidates with two delivered, so banks are wider than any single run shows.
- Authoring discipline: Section 9.4 length and no-invented-sources rules, Section 9.5 disagreement guidance (each fixture has a named axis of real disagreement), and the rebuttal acknowledgement rule make engagement visible in the text itself.
- Visible protocol variety: at least two personas across the fixtures fail steelman attempt 1 on coverage and recover on attempt 2 (Section 9.4), so the signature mechanic demonstrably changes the transcript.
- Judge reasoning is tied to the actual scorecard gaps via template placeholders (Section 9.2), so verdicts do not read as interchangeable boilerplate.
- Honest residual risk: with three fixtures, a reviewer who runs the same fixture twice sees the identical debate by design (determinism). The README frames this as a feature of the demo mode and points to live mode for variety. The builder must not add fake randomness to mock mode to disguise repetition; that would break determinism tests J6 and J7.

R2. Steelman loop deadlock or bypass. A bug could loop attempts forever or let a rebuttal slip through.
Mitigations: hard cap MAX_STEELMAN_ATTEMPTS equals 3 in one named constant, escalation path guarantees gate resolution, double gate checks (transition guard plus handler assertion), and tests P3 to P7 including a synthetic always-fail bank (P6).

R3. Judge inconsistency or implausible scores. Authored hints could produce a winner that contradicts the visible debate, or live scores could be malformed.
Mitigations: aggregation and confidence are local code in both modes, scorecard validation rejects malformed data (J4), protocol adjustments are limited and documented (Section 5.4), expectedOutcomes.js pins fixture results so a hint edit that flips a verdict fails tests until deliberately updated, and live scorecards get one retry then abort rather than a silently invented score.

R4. Streaming fragility. SSE disconnects, duplicate events after refresh, or a run loop tied to one connection could corrupt the viewing experience.
Mitigations: turns are stored before broadcast, replay on connect is authoritative, the client deduplicates by turn id and orders by seq, the run loop is owned by the server registry not a connection (Section 7.4), and the step plus polling path is a full fallback implemented and tested (I1, Section 8.3.2).

R5. Live mode scope creep or prompt drift breaking the protocol.
Mitigations: live mode is M8, after the mock demo is accepted; all live outputs pass the same validators; prompts are built in the agent layer from the same context objects; the state machine and gate are mode independent code, so a model cannot skip a phase, it can only fail and abort the session.

R6. Fixture authoring invents facts. Invented studies or statistics would undermine the evidence quality story and violate the no fabrication rule.
Mitigations: the explicit authoring ban in Sections 3.3 and 9.4, reliance on definitions, the stated fixture contexts, and everyday examples, plus a builder self-review of every evidence string against that rule before M2 is marked done (recorded in the Build Log).

R7. Share link overpromising. A local demo link is not a hosted permalink.
Mitigations: the UI caption states the limit plainly (Section 8.6), and the downloadable PNG is the durable share artifact. No hosted sharing is claimed anywhere in UI copy or the README.

R8. Scope growth (accounts, persistence, more debaters, tournaments).
Mitigations: non-goals in Section 1.4 are explicit; the two debater protocol, the store interface (which already allows the file option), and the fixture shape are the extension points if the user later approves more scope. The builder must not add features outside this plan.

## 14. Build Log

(Progress notes are appended below this line by the builder, newest at the bottom, each entry dated, with the milestone id and the tests or checks that passed. This section is intentionally empty in the plan.)


## Build Log Entry: 2026-10-20, Builder run (M1 to M7)

What was built: the complete mock mode project per Sections 11 and 12. Server (config, httpServer with traversal protection, routes, SSE with replay, heartbeat, and a server owned run loop), engine (10 state machine with the exact transition table, phase handlers with the double guarded rebuttal entry, deterministic argument selector, steelman checker with MAX_STEELMAN_ATTEMPTS, judge with rubric weights, margin confidence table, tie rule, and penalty clamp), agents, LLM client interface with a fixture backed mock client and validators, memory and file stores, all 3 fixture questions with complete argument banks (openings, rebuttals, closings, 3 steelman restatements per persona, cross-examination questions with keyed answers, verdict templates), and the full web app per DESIGN.md (Fraunces, Source Serif 4, IBM Plex Mono; Chamber Black, Parchment, and Brass; single column transcript on a ruled record line; case caption, Act dividers, indented ruled steelman blocks with gate pills, official record scorecard, double bordered verdict card; share tools with copy link and honest local only caption, copy summary, and canvas PNG at 1200 by 630). Two personas fail steelman attempt 1 on coverage and recover on attempt 2, as required: Mira Chen (hot-dog-sandwich) and Daniel Brooks (sf-job-vs-nyc). Expected outcomes were recorded from real engine runs and match on every run: hot-dog-sandwich, Negative wins 7.70 to 7.35, margin 0.35, Lean 0.58, 29 turns; sf-job-vs-nyc, Option A wins 8.20 to 7.20, margin 1.00, Lean 0.68, 29 turns; remote-work-default, Pro wins 8.90 to 7.40, margin 1.50, Clear 0.80, 27 turns.

Test results: 34 tests, 34 pass, 0 fail, run with: node --test tests/*.test.js (see deviation 1). By suite: stateMachine (U1, P2) 2 pass; argumentSelector (U2, U9) 6 pass; steelman (U3, P6) 3 pass; judge (J1 to J5, U4, U5) 5 pass; fixtures (U8 plus the attempt 1 failure count) 3 pass; validate (U6) 1 pass; store (U7, I8) 2 pass; protocol (P1, P3, P4, P5, P7, P8, P9, P10, J6, J7, J8 across all 3 fixtures) 6 pass; api (I1, I2, I5, I6, I7) 4 pass; sse (I3, I4) 2 pass. demo.sh runs the full suite plus one complete hot-dog-sandwich debate and prints the verdict above: green. Fixture self review (R6): every evidence and answer string was checked against the no invented sources rule; banks use definitions, the stated fixture contexts, and everyday examples only, with no named studies, statistics, or quotations.

Manual checks: M1, M2, M3 could not be performed in a live browser in this builder environment. HTTP level smoke checks passed instead (health, shell HTML, stylesheet, debate creation returning OPENING with 2 setup turns, and a full debate through both the engine and the step API). Browser confirmation of the phase indicator, gate badges, auto scroll, PNG legibility, and the 390px layout remains open for Anshuman.

Deviations from the plan or design, with reasons:
1. Test invocation: PLAN Sections 10 and 11 specify node --test tests/ and package.json keeps that exact script. On the Node 24 runtime in this environment that form fails to resolve the tests directory, so README.md and demo.sh use the shell expanded form node --test tests/*.test.js, which runs the identical suite. On Node 18 the plan form works as written.
2. Fonts conflict: PLAN Section 8.1 says no external fonts and system stack only, while DESIGN.md Section 2.1 requires Google Fonts loading for Fraunces, Source Serif 4, and IBM Plex Mono. Per the build instruction (plan for behavior, design for visuals), DESIGN.md was followed, with the exact fallback stacks so the app degrades offline.
3. PNG size conflict: DESIGN.md Section 4.4 describes a 1200 by 1500 card export, while PLAN Section 8.6 specifies a fixed canvas of 1200 by 630. PLAN was followed (1200 by 630), per the build instruction naming the plan mechanism.
4. Turn alignment conflict: PLAN Section 8.4 describes debater turns aligned left and right on wide screens, while DESIGN.md forbids chat alternation and mandates a single left aligned column on a record line. DESIGN.md was followed.
5. Scorecard labels: DESIGN.md Section 5.8 lists criterion labels (Strength of Argument, Use of Evidence, Fairness of Steelman, Responsiveness, Clarity) that differ in wording from the PLAN Section 5.1 display names. The scorecard table uses the DESIGN labels mapped to the plan rubric keys, in the DESIGN order. Totals in the table and verdict card are the plan weighted totals (0 to 10), not summed scores. Verdict reasoning uses the plan display names, as PLAN Section 5.3 requires.
6. Live mode (M8, optional): llm/liveClient.js contains the provider fetch helper with the one retry rule and generatePersonas for custom questions. The per phase live generation methods are documented interface stubs that throw a clear error, because M8 is explicitly optional and last priority, and no API keys are available in this environment to verify live debates. Mock mode is complete and unaffected. This is a stub at the documented interface, recorded here honestly rather than presented as finished live mode.
7. J6 fresh process leg: the automated test compares two runs in one process. Cross process determinism was verified manually: separate demo.sh and engine runs reproduced the pinned expectedOutcomes exactly.
8. Case numbers and judge name are display constants from DESIGN.md examples (CASE NO. 0147, The Hon. A. Whitmore, Presiding), since neither document assigns per session values for them.

## Build Log Entry: 2026-10-20, Deterministic upgrade (live mode removed)

What changed: a surgical reframing so the shipped product is unambiguously deterministic technical AI with zero model calls in its loop. The audit behind this entry found that the protocol engine (engine/stateMachine.js), the steelman checker (engine/steelmanChecker.js), and the judge (engine/judge.js) were already 100 percent algorithmic, and that all debate content in the default mode was already composed from fixture argument banks by engine/argumentSelector.js. The liability was framing plus one real stub: the llm/ folder held live provider fetch code and a mode branching factory, and the config, API, and UI surface all described a live mode that was never completed.

Removed: llm/liveClient.js (deleted, no replacement) and llm/llmClient.js (the mode branching factory, deleted). Renamed: the llm/ directory is now compose/. llm/mockClient.js became compose/composer.js exporting createComposer() with composition language throughout (composeOpening, composeSteelman, composeRebuttal, composeCrossExamQuestions, composeCrossExamAnswer, composeClosing; evaluateSteelman kept, delegating to engine/steelmanChecker.js). generateScorecard was deleted after a grep confirmed nothing calls it (the judge computes the scorecard locally in engine/judge.js), and generatePersonas was deleted. llm/validate.js became compose/validate.js with unchanged behavior. engine/debateEngine.js now creates the composer directly, engine/phaseHandlers.js uses rt.composer, and agents/debaterAgent.js calls composer.compose methods. server/config.js now returns only { store, port } and validates only SETTLE_IT_STORE and PORT; legacy live mode variables are simply ignored. server/routes.js: /api/config returns { engine: "deterministic", customQuestionsEnabled: false, maxSteelmanAttempts }, /api/health reports engine deterministic, and a custom question POST returns 400 with code CUSTOM_NOT_SUPPORTED and an explanation that the engine debates its curated motions, each with a complete argument bank, and involves no language model. public/views/questionPicker.js drives the custom panel off config.customQuestionsEnabled, keeps it disabled, and carries the same explanation as its note copy. .env.example now lists only SETTLE_IT_STORE and PORT with a header stating there are no API keys and no model configuration because the engine is deterministic. demo.sh no longer passes the removed mode variable. README.md: the Modes and environment variables section was rewritten as Deterministic by design, and a no model proof line was added to What a recruiter should notice.

Why: the product was already deterministic in substance. Keeping a stub live mode, provider key validation, and custom questions need live mode copy made the shipped artifact claim an architecture it did not have. Removing the surface makes the claim and the code match, which is the point of the portfolio piece.

Test counts: before, 34 tests, 34 pass, 0 fail. After, 37 tests, 37 pass, 0 fail, run with node --test tests/*.test.js. The 3 new tests live in tests/noModel.test.js: a runtime tripwire that replaces global fetch with a counting stub that throws and runs one full fixture debate end to end through buildApp, createSession, startDebate, and runToCompletion, asserting completion, a verdict, and a fetch count of 0; a determinism test running hot-dog-sandwich twice in fresh app instances and asserting deep equality of verdicts, scorecards, and full turn sequences (timestamps stripped, session id pinned); and a static scan of engine/, agents/, compose/, server/, and data/ asserting no provider endpoints, keys, fetch calls, or live mode strings remain, and that llm/ and llm/liveClient.js no longer exist. Existing test edits were minimal: tests/api.test.js updated the custom question error code assertion from CUSTOM_REQUIRES_LIVE to CUSTOM_NOT_SUPPORTED (same 400 rejection behavior) and the health assertion from mode mock to engine deterministic (required by the config change), and tests/validate.test.js updated its import path from llm/validate to compose/validate. bash demo.sh runs green end to end with no API keys, and the hot-dog-sandwich verdict is unchanged (Negative wins 7.70 to 7.35, margin 0.35, Lean, 29 turns), confirming no engine behavior moved.

package.json test script fix: the test script changed from node --test tests/ to node --test tests/*.test.js so npm test works on this Node 24 runtime, matching demo.sh and README.md. This closes deviation 1 from the previous log entry.

Honest note on live mode: deviation 6 in the previous log entry recorded live mode (M8) as stubbed at the documented interface. Live mode was removed rather than completed, by design decision. There is no live mode, no provider client, and no path to one in the shipped source; adding a new debate motion means authoring a complete argument bank, not calling a model.
