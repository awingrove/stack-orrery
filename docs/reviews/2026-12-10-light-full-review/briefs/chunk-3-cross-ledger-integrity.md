# Chunk 3 — Cross-ledger integrity (facts brief)

- **Date:** 2026-12-10 · facts only · repo at HEAD 8eecb98. Registers:
  `docs/factory/technical-debt.yaml` (436 L); `docs/factory/slice-metrics.yaml` (1715 L, 39 entries).

## 1. technical-debt.yaml — open rows vs realized paydown

| id         | title claim / where-paths                                                                                                                      | paydown names            | repo check                                                                                                                                                                                               |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TD-7 open  | no guard signal for file-size write-arounds (line width, comment-thin); guard-file-size.mjs, extract-session-metrics.mjs 327 L                 | residual Stage R6a scope | `what`: "PARTIALLY PAID (R6a-guard-hygiene-suite, PR #43): scripts/ joined the file-size scan set at a 400-line cap" — narrowed                                                                          |
| TD-8 open  | panel mirrors/teaching drift from sim; inspector-source.js:244-269, teaching.js                                                                | Stages R3a/R3b           | **divergence:** R3A/R3B landed (PRs #41/#42, briefs ticked) but row still open and `what` carries no narrowing clause                                                                                    |
| TD-9 open  | contract knowledge duplicated across layers; model.js:15, panel.js:36, 7× MINI_IP, engine/router defaults                                      | Stages R2a/R2b           | **divergence:** R2A/R2B/R2C landed (briefs ticked; R2B note "MINI_IP copies outside addresses.js = 0") but row still open, `what` has no narrowing                                                       |
| TD-10 open | six files pinned at gates; viewport.js 300/300, canvas.css 299/300, panel.html 548/550, engine.js 298, trace.js 294, inspector-state.js:79-141 | Stages R5a/R5b           | `what` narrowed: panel.spec clause "paid down 2026-12-04 by the R5a split into panel-overload / panel-stage-ladder / panel-hygiene specs plus panel-helpers.js" — matches R5A entry; R5b/c/d/e unbriefed |
| TD-11 open | ledger conventions blur interventions; candidates lack register home; slice-metrics.yaml:588, :892                                             | Stage R6b                | **divergence:** no R6b brief exists in docs/plans/; R5A entry records one "considered-and-declined ... (the R6b concept, pre-rule)" note only                                                            |

- **DL-7 closed_in** names the guard rule; verified
  `scripts/guard-metrics.mjs:78-81`:
  `} else if (/^\s*- \[ \] /m.test(readFileSync(entry.brief, 'utf8'))) {`
  → ``errors.push(`${label}: brief '${entry.brief}' has unticked steps —
entry-to-tick pairing (DL-7)`)``. Same change 79fb691 ("DL-7 row +
  guard-metrics entry-to-tick rule (same-change capture per AGENTS §4)").
- **DL-8 closed_in** names factory-kit#11 + the R3d brief amendment;
  verified `docs/plans/2026-12-03-r3d-panel-pure-core-tests.md:68-70`:
  "NAMED NEGATIVE (amended 2026-12-04 after the executor's DL-6 stop;
  DL-8 — the original tick-label pin is unobservable through any surface
  this brief permits): the relabel is `hop > 0`-conditioned". Kit side
  (#11) is cross-repo, not verifiable here.

## 2. slice-metrics.yaml — entries since 2026-10-31 (16; map estimated ~14)

All 16 carry lead_model / agent_model / session_id / tokens_* / cost_usd;
agent `cheap` ×15, `worker` ×1. HI/GF/esc = human_interventions /
guardrail_failures / defects_escaped, per entry:

- `glm-5.3-flash` paid — R1A, R1B (0/2/0); R2A (0/4/0); R2B (0/1/0);
  R2D (0/2/0); R2E (0/1/0); R3C, R6A, COCKPIT-CALIBRATION (0/0/0);
  R3D (1/2/0); R5A (1/1/0); MODEL-TIERS (0/2/0)
- `mimo-v2.6-flash` paid — R2C, R3A, R3B (0/0/0)
- `mimo-v2.6-flash-free` — STE-LEARNINGS-CAPTURE (0/1/0)

- Tier rule dated 2026-12-08: 15/16 entries predate it (fact) and record
  `agent: cheap`; MODEL-TIERS is "First ledger entry recorded under the
  tier vocabulary" (`agent: worker`). guard-metrics.mjs:39-41 accepts both
  ("cheap and frontier stay accepted for entries recorded before the
  tiers"; AGENT_CLASSES adds worker|strong|reserved).
- Free-variant agent_model among the 16: STE-LEARNINGS-CAPTURE
  (`opencode/mimo-v2.6-flash-free`, ratified fallback) — a free variant of
  a Worker model ⇒ Worker per AGENTS.md.
- Brief dates: R1A/R1B 11-01; R2A..R6A 11-02; STE 11-23; R3D 12-03; R5A
  12-04; COCKPIT 12-07; MODEL-TIERS 12-08 (all 2026).

## 3. Brief ticks vs ledger (16 briefs, 2026-11-01 → 2026-12-08)

All 16: unticked `- [ ]` = 0, ticked 3 each (r2a: 4); 73–119 lines, all
≤120. No unticked brief alongside a ledger entry.

## 4. Manifests

- `slices.yaml` 315 L: 3 slices (SHELL, SIM, PANEL) + allowlist.
- `storymap.yaml` 573 L: 6 activities, 13 tasks (SHELL-1; SIM-1..6;
  PANEL-1..6), 62 stories.
- Task ids cited in R-series ledger notes all exist: SIM-1 (:24), PANEL-1
  (:72), SIM-2 (:283), SIM-6 (:471) (R2B→SIM-1+PANEL-1; R2C→SIM-2;
  R1A→SIM-6; R3D/R3B→PANEL-1).
- `node scripts/guard-story-refs.mjs` exit 0: "OK (456 refs — 332 unit,
  124 e2e — all files and fragments resolve)".
- slices.yaml + storymap.yaml changed in 15 commits since 2026-10-31.

## 5. Guards (scripts/) + cockpit

11 `guard-*.mjs`. Added since 2026-10-31 (git log --diff-filter=A):
85afa23 (2026-11-02) → `guard-determinism.mjs`,
`guard-modeling-hygiene.mjs`, `guard-no-inline-html.mjs`, plus
`scripts/check-pr-notes.mjs` (CI-only, "not guard-all" per R6A note).
Modified: guard-metrics (entry-to-tick :78-81; tier classes :39-41);
guard-file-size (TD-7/TD-10: scripts/ joined scan at 400). The model-tiers
**supervision** instrument lives in `scripts/cockpit.mjs` (:310-322), not
guard-metrics. Negative-path proofs recorded in R6A-GUARD-HYGIENE-SUITE
notes: "determinism fires on a temp .js fixture with Math.random and is
clean after deletion; modeling-hygiene fires on a dotted-quad
('1.2.3.4'); no-inline-html names all three classes (inline handler /
inline style / non-module <script) on a temp page; check-pr-notes exits 1
on an empty PR_BODY and 0 on real PR #31's body".
`scripts/cockpit.mjs` 399 L. 4bc71d6 (2026-12-07, COCKPIT-CALIBRATION
step 2) added 284 L here + `.github/workflows/cockpit.yml` (102) +
`.github/cockpit-paths.yml` (26); a651892/8eecb98 brought it to 399.
MODEL-TIERS note: "stands at 399 of the 400-line guard limit; the next
instrument needs a split". Protected paths (`:115-133`): "NAMED when the
path text appears verbatim between the 'Decisions needed' heading and the
next heading; a body without that heading leaves every protected path
UNNAMED." Supervision (`:310-322`): flags "lead and executor on the same
model"; flags "reserved tier without a recorded human decision" unless
the PR decisions section or brief records it.

## 6. AGENTS.md amendments since 2026-10-31

git log: 8d118d9, 6cff715, 8c39edf, cf65837, 79fb691, a651892. Section
headers in current file: `## Model tiers` (:59); `## PR handling
(user-directed, 2026-10-26)` (:181).

## 7. Recommendations stages NOT executed (recs + brief glob)

- **R4** (4-02..6-06): "fold into R3d/R5a as capacity allows" — no
  R4-named brief.
- **R5b** canvas-nodes-rehome, **R5c** viewport-input-split, **R5d**
  inspector-state-data-module, **R5e** engine-trace-pre-splits: no briefs;
  R5e engine-half ran under the R2E entry ("R5e PULL-FORWARD slice"),
  trace-half not.
- **R6b** ledger-convention-right-sizing: no brief (TD-11 open;
  solicited/unsolicited split + considered-and-declined subsection
  unlanded).

## Numbers verified

16 briefs grep '- [ ]' (0 unticked, 3 ticked each) · TD rows: 5 open, no narrowing in TD-8/TD-9 what, narrowed TD-7/TD-10 · guard-metrics grep tier|unticked: 6 hits, :78-81 quoted · r3d brief grep amended: 4 hits, :68-70 quoted · wc slices/storymap/cockpit 315/573/399 · storymap grep SIM-1|SIM-2|SIM-6|PANEL-1 4/4 · guard-story-refs run: 456 refs, exit 0 · git log --diff-filter=A scripts: 1 commit (3 guards + check-pr-notes) · git log AGENTS.md: 6 commits, 2 headers · ledger entries since 10-31: 16 (map ~14) · glob docs/plans 2026-11/12: 16 briefs, no R4/R5b-e/R6b.
