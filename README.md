# Settle It

An AI deliberation room. Bring a question, watch two debater agents argue it under a strict enforced protocol, pass a steelman gate before any rebuttal is allowed, and receive a rubric scored verdict from a separate judge.

Deep dive: [ARCHITECTURE.md](ARCHITECTURE.md) explains the shipped system in full: component map, a step by step run, the selection and judging rules, storage, the test suite and its limits, and how to add a question.

## What it does

- Pick one of three fixture questions and watch a complete debate unfold turn by turn in the browser: Opening Statements, Steelman Round, Rebuttal, Cross-Examination, Closing Statements, Judging, Verdict.
- The signature rule is enforced in code, not in prompts: no agent may rebut until that agent has restated the opposing position fairly and the Steelman Checker has accepted the restatement (coverage at or above 0.75, zero distortion flags, maximum 3 attempts). Rejection, feedback, retry, and escalation with a judge penalty are all visible transcript events.
- The judge never debates. It scores both sides against a fixed five criterion rubric, computes weighted totals locally, and issues a verdict whose confidence comes from the score margin by a fixed table.
- Every completed debate produces a verdict view with an official record scorecard, decisive moments, share tools (copy link, copy summary), and a downloadable verdict card PNG drawn on a canvas at 1200 by 630.

## Why it matters

Most multi agent demos let models improvise and call the transcript a system. Settle It shows the opposite discipline: a 10 state protocol state machine, a double guarded rebuttal entry (transition guard plus handler assertion), structured arguments (claim, evidence, tags) that a judge and tests can inspect, deterministic replay, and judging math that is local, calibrated, and testable. It is a small, complete example of protocol first agent system design for forward deployed engineering work: the interesting engineering is the enforcement, not the generation.

## Run it

Requirements: Node 18 or newer. No install step, no dependencies, no API keys, no network needed for the demo.

```bash
node server/index.js
```

Then open http://127.0.0.1:5177 in a browser, pick a question, and watch the debate. The port can be changed with the PORT environment variable.

Tests (Node built in test runner, no test dependencies):

```bash
node --test tests/*.test.js
```

One command demo (test suite plus one full fixture debate end to end, printing the verdict):

```bash
bash demo.sh
```

## Tech stack

- Node 18+ standard library only (http, fs, path, crypto). Zero npm dependencies, no build step.
- Plain HTML, CSS, and JavaScript in the browser, using native ES modules with relative imports only. No framework, no bundler.
- Server sent events for live streaming. If the stream fails, the browser falls back to polling the transcript while the server side run loop continues. A separate step route (POST /api/debates/<id>/step) can drive a full debate on its own without streaming.
- In memory transcript store by default. Set SETTLE_IT_STORE=file for a JSON file per session store under data/sessions/. Data in the default memory store is lost on server restart.

## The protocol

Phases run in this exact order and cannot be skipped or reordered, because a state machine in engine/stateMachine.js encodes the allowed transitions and rejects all others: Opening, Steelman Round, Rebuttal, Cross-Examination, Closing, Judging, Verdict. Rebuttal entry is guarded twice: the STEELMAN_ROUND to REBUTTAL transition checks that both debaters are accepted or penalty resolved, and the rebuttal handler asserts the same condition again at handler start.

Steelman gate: the checker acts as the opponent proxy and is the sole acceptance authority. A restatement is accepted if and only if coverage is at least 0.75 and there are no distortion flags. Each debater gets at most 3 attempts. If attempt 3 is rejected, rebuttal proceeds with a penalty flag and the judge scores steelman fidelity at the penalty level. In the shipped demo, two personas fail attempt 1 on coverage and recover on attempt 2 (Mira Chen in the hot dog debate, Daniel Brooks in the SF or NYC debate), so rejection and retry are visible without hunting for them.

## Judging rubric and confidence

Criteria and weights (fixed, stored on every scorecard):

| Criterion | Weight |
| --- | --- |
| Evidence Quality | 0.25 |
| Logic | 0.25 |
| Responsiveness | 0.20 |
| Steelman Fidelity | 0.20 |
| Clarity and Persuasiveness | 0.10 |

Each criterion is an integer from 0 to 10 per side. The weighted total is the sum of score times weight, computed locally. A margin below 0.30 is a tie (Split decision). Confidence is computed from the margin only: tie 0.50 (Coin flip), margin 0.30 to 0.79 gives 0.58 (Lean), 0.80 to 1.49 gives 0.68 (Lean), 1.50 to 2.49 gives 0.80 (Clear), 2.50 or above gives 0.90 (Strong). Confidence expresses score separation under this rubric, not a probability that the winning position is true.

Scores start from authored per persona score hints and are adjusted only by protocol performance: steelman outcome adjusts Steelman Fidelity, and citing delivered arguments in both cross-examination answers adjusts Responsiveness. Scores therefore substantially reflect authored hints, adjusted only by protocol performance (steelman and citation behavior). Verdict reasoning is tied to the actual scorecard: templates receive the two criteria with the largest score gaps, so the stated reasons match the numbers.

## Deterministic by design

There is no language model anywhere in the loop and no live mode. The AI is a 10 state protocol state machine (engine/stateMachine.js), a steelman gate that scores restatement coverage and distortion algorithmically (engine/steelmanChecker.js), a rubric judge whose scoring math is local code (engine/judge.js), and content composed from curated argument banks by retrieval and composition rules in engine/argumentSelector.js, assembled by compose/composer.js. Every debate runs end to end with zero network calls and zero API keys, and the same question produces the identical transcript, scorecard, and verdict on every run. Legacy live mode variables are simply ignored if present.

| Variable | Values | Default |
| --- | --- | --- |
| SETTLE_IT_STORE | memory, file | memory |
| PORT | port number | 5177 |

Custom questions are not supported precisely because a debate requires a complete argument bank: openings, rebuttals, closings, steelman restatements, and cross examination questions with keyed answers. Adding a new motion means authoring a bank, not calling a model. The custom question form in the picker is visible but disabled, with that explanation. See .env.example for the full list.

## Sharing, honestly

Copy link copies the verdict view URL. The link works for anyone running the same local server with the session still in its store, and the UI states that limit plainly: "Link works while this local demo server is running and the debate is in its history." No hosted sharing is promised. The downloadable PNG is the durable share artifact for a local demo.

## Honest limits

Fixture replays are deterministic by design: the same question produces the identical transcript, scorecard, and verdict on every run. Fixture evals prove protocol compliance and determinism, not LLM quality. They can prove that the protocol is enforced by code, the steelman gate cannot be bypassed on the tested paths, selection is deterministic and non repetitive, judging math and calibration match the specification, the API and streaming contract hold, and the shipped debates are coherent as authored. They cannot prove that debate quality generalizes beyond the three authored topics, that scores correspond to any external notion of argument quality, or that confidence values are probabilities of correctness. A fixture verdict is evidence that the pipeline works, not that the winning position is right.

## What a recruiter should notice

- Protocol as code: the 10 state machine, the transition table, and tests that assert phase order, gate ordering on real transcripts, retry caps, and escalation (tests/protocol.test.js, tests/steelman.test.js).
- The double guard on rebuttal: canTransition in engine/stateMachine.js plus assertGateResolved in engine/phaseHandlers.js, with a test aimed at each layer.
- Determinism as a feature: selection is sorting only (strength, tag match score, then bank order; no randomness is called by any selector), expected outcomes pinned in data/fixtures/expectedOutcomes.js, and a determinism test that runs fixtures twice and compares turn text, scorecards, and verdicts. Session ids and timestamps still vary per run unless a test pins them. ARCHITECTURE.md section 5 covers the exact rules, including the exported hashOrder helper that no selector currently uses.
- Judging you can audit: rubric, weights, adjustments, tie rule, and the margin to confidence table are all local code with boundary tests (tests/judge.test.js), and the verdict reasoning names the criteria that actually separated the sides.
- Streaming done carefully: turns are stored before broadcast, reconnecting replays the stored record, the client deduplicates by turn id and orders by seq, the run loop is owned by the server rather than one connection, and the polling step path is a full tested fallback.
- No model in the loop, proven: tests/noModel.test.js replaces global fetch with a throwing counter, runs a full debate end to end, and asserts the counter stayed at zero, then checks that two fresh runs are deep equal and statically scans the shipped source for provider endpoints, keys, and live mode surface.

## Project layout

See ARCHITECTURE.md for how the shipped system works. See PLAN.md for the original specification (protocol, schemas, API, test plan, build order) and DESIGN.md for the visual specification (debate hall identity, Fraunces and Source Serif 4 and IBM Plex Mono, Chamber Black and Parchment and Brass, single column transcript on a ruled record line). The Build Log at the end of PLAN.md records what was built, test results, and any deviations. Note that PLAN.md also describes a live model mode that was removed before shipping; the second Build Log entry records the removal, and there is no live mode in the code.
