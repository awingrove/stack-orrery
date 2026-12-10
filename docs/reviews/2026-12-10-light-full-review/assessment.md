# Light Full Review — Overall Assessment

- **Date:** 2026-12-10
- **Class:** full review (delta-scoped, cadence reset recorded here). Scope
  adjudication and chunk map: `map.md`. Instruments: none (per map).
- **Method:** 3 fact briefs (researcher sub-agents, verified numbers) →
  3 review reports by `opencode-go/qwen3.7-plus` (reviewer tier), every
  brief citation verified against source (chunk 1: 27/27, chunk 2: verified
  with one brief gap recorded as 2-04, chunk 3: no mismatches) → this
  aggregation. No `deep_dive` escalations were requested; Gemini 4 Argon
  was on call and unused.
- **Inputs:** `reports/chunk-{1,2,3}-*.md`. Raw counts: **0 Critical,
  1 High, 4 Medium, 8 Low, 12 Praise.** After de-duplication and premise
  triage: **0 Critical, 1 High premise, 3 Medium clusters, 4 residual Low,
  12 Praise.**

## Executive verdict

**No Critical defects. The October review's paydown held.** Three
independent verifications, one per chunk:

1. **The shared seams are real.** `lbEnqueueHop` (1 implementation, 3 call
   sites, branch-by-branch CHECKS), `finalHop` (one hop-count surface for
   both machines + the panel, refusal-as-own-shape pinned), and the
   engine-snapshot extraction (pure delegation, key-order pin) all
   verified clean — the October ranks 1–3 defect classes cannot reappear
   through their old sites.
2. **The teaching surfaces that were re-bound actually bind.**
   TRACE_VOCAB's drawer→walk→frozen-export triangle is structural (2-01);
   the hop-targets tuple tables fully cover the old matrices with
   counter-examples pinned on both unit and e2e sides (2-06, 2-07); the
   R5a split is genuinely by responsibility (2-05).
3. **The process ledgers are honest in every mechanically-checked
   dimension.** All five guards added since October bite (probes re-run,
   3-09); manifests fresh with the guard wired into `npm run verify`
   (3-11); 16 briefs ticked and ≤120 (3-12); DL-7's entry-to-tick rule
   verified in code (3-06); DL-8's this-repo amendment present (3-07);
   ledger tier semantics transitioned correctly (3-10).

**Where the risk now sits:** the register's prose layer — paydown stages
landed but their register rows were not reconciled in the same change
(rank 1), and two paydowns carry residuals their rows don't name
(TD-9's defaults home is 3/5 complete at the engine constructor; TD-8's
mirror-content drift is real under shape-only parity pins).

## Merged finding register (ranked by impact)

Each entry merges chunk findings; all live in the chunk reports with
quoted evidence. Findings enter the register (rule 5) — the rows named in
**Register follow-through** below are amended in this same change.

### Rank 1 — HIGH — Paydown stages land without register-row reconciliation (3-01, 3-02, 3-03)

**Premise (triage doctrine):** _the register row's lifecycle ends at
paydown-slice merge, not at row reconciliation — narrowing and closure
live in slice notes, not the row._ Three symptoms, one decision: TD-9's
seven named sites are all paid (verified per site by the reviewer) but the
row is open with an unnarrowed `what`; TD-8's label+vocab drift vectors
are closed but the `what` still reads as if nothing landed; TD-11's
paydown stage (R6b) was considered-and-declined with the decline recorded
only in a ledger note. The metrics guard enforces brief ticks (DL-7) but
nothing ties a landed paydown to its row. **Fix:** rule-text amendment
(AGENTS.md §2 Step 3, this change) + the reconciliation itself (below) +
a brief-sized guard extension staged in recommendations.

### Rank 2 — MEDIUM — Defaults one-home is incomplete at the engine constructor (1-01, 1-02 merged)

`engine.js` imports three `DEFAULT_*` values and inline-literals the other
two (`replicationLagTicks = 3` :43, `jobDurationTicks = 2` :48) plus an
`edgeTtlTicks = 10` (:55) that has **no DEFAULT\_ home at all**;
`webserver.js:38` mirrors `serviceRate = 4` without importing;
`registry.js:52-57` hardcodes stage-6 seats that overlap `addresses.js`
exports. The R2b paydown unified the _seven named_ sites but the
constructor-layer defaults stayed literal (the R2b ledger documented this
scope-out for two of them; `edgeTtlTicks` predates any home). A retint of
lag or job duration must grep, not follow imports. **Fix:** register TD-13
(residual row, this change); brief-sized slice: import the two homes,
mint `DEFAULT_EDGE_TTL_TICKS`, extend `defaults.test.js` to pin engine
constructor defaults.

### Rank 3 — MEDIUM — Inspector mirror parity pins are structural on shape, cosmetic on content (2-02, 2-03)

`inspector-parity.test.js` `pinsFor` checks key-set, file resolution,
factory-name, and EXCERPT_NOTE presence — none inspect the code body. The
workerqueue mirror omits the crash/redelivery machinery the stage-5
teaching story names, references an undeclared `nextJobId`, and returns an
undefined `snapshot`. This is TD-8's residual the October review already
knew about (option-c fetch-render deferred); the light review adds the
specific shape: **parity pins give shape-only protection, so content drift
is detectable only by eye review.** **Fix:** narrow TD-8's `what` (this
change); recommendation R9 stages either the content-shape pin (mirror
must mention each method the real snapshot returns) or the excerpt
cleanup.

### Rank 4 — MEDIUM — Cockpit tier supervision is prose-only (3-08)

The model-tiers supervision (cockpit.mjs :310-322) flags same-model
lead/executor and reserved-without-decision in the PR comment but exits 0
— a tier deviation never blocks. Whether this should gate is a human
process decision, not a code defect. **Fix:** register TD-14 open with a
decision-needed paydown (hard gate in guard-metrics, or a documented
decline).

### Rank 5 — LOW residuals (1-03, 1-04, 2-04)

Polish, brief-sized: `bumpTick` parameter name misleads at the cdn-chain
call site (1-03); the refusal-card trailing token is unsourced at two sim
mint sites — `TRACE_VOCAB.refusedCard` should compose both frames' tails
(1-04); stale `e2e/panel.spec.js` comment pointers survive in
`url-state.js:9` and `journey-log.test.js:9` (2-04). Staged as
recommendation R10; small enough to ride any future slice touching these
files.

## Praise register (12 findings, all verified)

- **1-05/1-06/1-07** — the three paydown seams (lbEnqueueHop, finalHop,
  engine-snapshot) are the model for extraction discipline: one home,
  branch CHECKS, key-order pin.
- **2-01** — the TRACE_VOCAB triangle is a genuinely structural TD-8 pin;
  drift cannot happen silently on the vocab surface.
- **2-05/2-06/2-07** — R5a split and hop-targets coverage: clean paydowns,
  counter-examples pinned on both sides.
- **3-06/3-09** — DL-7 closure bites in code; all five new guards pass
  re-run negative-path probes.
- **3-10/3-11/3-12** — tier-vocab transition, manifest freshness, and
  brief discipline all mechanically enforced and verified live.

## Zero-Critical as evidence (rule 3)

What this review verified beyond its findings: 27/27 + all chunk-2/3 brief
citations matched source (0 brief-vs-code defects across 3 researchers —
the first review run with zero); determinism grep clean on all 26 sim
files; all 9 paydown modules within gates; 456 story-refs resolve; the
October register's silence ruled honest row-by-row; the ~14 delivered
slices' telemetry present and tier-semantics correct.

## Register follow-through (this change)

| Row   | Action   | Finding   | Note                                                                                                        |
| ----- | -------- | --------- | ----------------------------------------------------------------------------------------------------------- |
| TD-9  | closed   | 3-01      | all 7 named sites paid (R2a+R2b+R2c); residual → TD-13                                                      |
| TD-8  | narrowed | 3-02      | label+vocab drift closed (R3a/R3b); mirror-content drift open (2-02/2-03)                                   |
| TD-11 | closed   | 3-03      | R6b declined 2026-11-23 (STE-LEARNINGS notes); candidate-home part improved by DL-7-era same-change capture |
| TD-12 | new open | rank 1    | premise row: paydown lands without row reconciliation; rule text amended same-change                        |
| TD-13 | new open | 1-01/1-02 | defaults-home completeness residual (engine constructor, webserver, registry seats)                         |
| TD-14 | new open | 3-08      | tier supervision prose-only; decision-needed paydown                                                        |

Rule-doc capture: AGENTS.md §2 Step 3 gains the reconciliation sentence
(same change, TD-12). `recommendations.md` stages the fixes as R7–R10
brief-sized slices wired to these rows.
