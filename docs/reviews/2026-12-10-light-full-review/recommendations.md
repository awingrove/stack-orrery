# Light full-review recommendations — staged for the factory process

- **Source:** `assessment.md` (ranks 1–5, 2026-12-10). Findings live in
  `reports/chunk-{1,2,3}-*.md`; systemic rows are registered as
  **TD-12..TD-14** in `docs/factory/technical-debt.yaml`, and the register
  reconciliation itself (TD-9/TD-11 closed, TD-8 narrowed) is in the same
  change as this file.
- **Ordering principle:** register lifecycle first (the one systemic gap
  this review found), then the defaults-home residual, then teaching-surface
  content honesty, then polish. Each stage is brief-sized, independent, and
  leaves `npm run verify` green. Stages R1–R6 of the October review are
  DONE except its R5b/c/d/e and R4 stragglers — those stay staged as
  listed there (TD-10 paydown), unchanged by this review.

## Stage R7 — Register reconciliation guard (TD-12)

| Slice                              | Work                                                                                                                                                                                                                                                                                            | Finding ids      | Register |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | -------- |
| R7 `register-reconciliation-guard` | `guard-metrics.mjs` gains the row-reconciliation rule: an entry whose slice paid down, narrowed, or declined a register row requires that row closed or narrowed in the same change (or records the no-row adjudication). AGENTS.md §2 Step 3 already carries the rule text (this review's PR). | 3-01, 3-02, 3-03 | TD-12    |

Boundary-contract points for the brief: the guard must be the negative-case
kind (a simulated landed-paydown-with-open-row fixture reds, a reconciled
fixture greens); no new ledger field — reuse the entry's `notes:` marker or
brief metadata, adjudicated at Step 1.

## Stage R8 — Defaults-home completeness (TD-13)

| Slice                           | Work                                                                                                                                                                                                                                                                                                                                                                                       | Finding ids | Register |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | -------- |
| R8 `defaults-home-completeness` | engine.js:43/:48 read DEFAULT_REPLICATION_LAG_TICKS / DEFAULT_JOB_DURATION_TICKS; defaults.js mints DEFAULT_EDGE_TTL_TICKS = 10 and engine.js:55 reads it; webserver.js:38 imports DEFAULT_SERVICE_RATE; registry.js:52-57 consumes addresses.js seat exports (or its DOCUMENTS names the parallel home); defaults.test.js pins the engine constructor defaults (not only leaf factories). | 1-01, 1-02  | TD-13    |

Watch the R2b precedents: engine.js sits at 260/300 (imports are cheap,
one line each); webserver.js is at exactly 300/300 — the import line must
pay for itself (merge with the DEFAULT_FILES import block);
inspector-source.js displays webserver source verbatim, so a comment-only
change there shifts the excerpt-parity pins.

## Stage R9 — Mirror content honesty (TD-8 residual)

| Slice                       | Work                                                                                                                                                                                                                                                                                                                                             | Finding ids | Register |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- | -------- |
| R9 `mirror-content-honesty` | Extend inspector-parity's pinsFor with a content-shape check (the mirror must mention each method the real snapshot returns) AND clean the workerqueue excerpt (declare nextJobId, define snapshot, add the B-6e crash seam ~10 lines) — or adjudicate the October option-c (fetch-render) as the chosen retirement and drop the mirror instead. | 2-02, 2-03  | TD-8     |

Decision point at Step 1 (human design gate): content-pin vs fetch-render
is a teaching-UX choice (DESIGN.md amendment question if the inspector
gains a fetch-render pattern).

## Stage R10 — Polish + the tier-supervision decision (TD-14)

| Slice                           | Work                                                                                                                                                           | Finding ids | Register |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | -------- |
| R10 `tier-supervision-decision` | Human decision, then either a guard-metrics semantic gate (reserved entries require a decision annotation) or a documented decline in TD-14.                   | 3-08        | TD-14    |
| R10a `trace-helpers-naming`     | Rename `bumpTick` → `tickFor` (or add a CHECKS note naming the cdn-chain non-bumping contract) in trace-helpers.js:82; one test run green, no behavior change. | 1-03        | —        |
| R10b `refusedCard-sourcing`     | Compose both refusal frames' tails from TRACE_VOCAB.refusedCard (trace.js:135, trace-helpers.js:61); byte-identical frames pinned.                             | 1-04        | —        |
| R10c `stale-ref-sweep`          | Update the two stale `e2e/panel.spec.js` comment pointers (url-state.js:9, journey-log.test.js:9) to e2e/panel-hygiene.spec.js.                                | 2-04        | —        |

R10a–c are ≤10-line-sized items that may fold into any slice touching the
same files (the October Stage-R4 pattern); they do not require their own
briefs if so folded, but each carries its finding id in the entry notes.

## Carried forward from the October review (unchanged)

- Stage R5b/c/d/e (canvas-nodes-rehome, viewport-input-split,
  inspector-state-data-module, engine-trace pre-splits) — TD-10 residual;
  cockpit.mjs now at 399/400 joins the pressure watch (finding 3-04).
- Stage R4 stragglers (4-02/4-03/4-07..4-09, 5-04..5-07, 6-01/6-02/6-06)
  as listed in docs/reviews/2026-10-31-full-review/recommendations.md.
