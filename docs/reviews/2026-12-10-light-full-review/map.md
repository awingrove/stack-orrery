# Light Full Review — Delta-Scoped Chunk Map

- **Date:** 2026-12-10
- **Project:** stack-orrery (executable conceptual model of how a web stack works)
- **Class:** full review (resets the cadence), delta-scoped — the human chose
  the light form on 2026-12-10 with both triggers fired (count: ~14 ledger
  entries since the 2026-10-31 review; calendar: first merges of December).
- **Method:** same 4-phase pipeline — (1) this chunk map, (2) per-chunk fact
  briefs by researcher sub-agents, (3) per-chunk review reports by
  `opencode-go/qwen3.7-plus` (reviewer tier; `deep_dive` escalation to
  `opencode-go/gemini-4-argon` via the orchestrator), (4) orchestrator
  aggregation into `assessment.md` + register/recommendations follow-through.
- **Scope adjudication:** the delta since 2026-10-31 is almost entirely the
  October review's own paydown (R1a–R3d, R5a, R6a) plus cockpit-calibration
  and model-tiers. This review therefore audits (a) the surfaces those
  paydowns created or reshaped, and (b) the process ledgers the paydowns
  claimed against. Unchanged-from-October surfaces are NOT re-swept — the
  October assessment stands for them; only its open findings are re-checked
  through chunk 3.
- **Instruments:** none this run. No mutation pass, no similarity scan, no
  unproven-load table. Findings cite briefs-verified-against-source and
  greps/scripts the researchers run, not batch instruments. Zero-Critical
  here is still an evidence event (rule 3).
- **Artifacts:** `docs/reviews/2026-12-10-light-full-review/` — `map.md`
  (this file) → `briefs/chunk-{1,2,3}-*.md` → `reports/chunk-{1,2,3}-*.md`
  → `assessment.md`, plus register/recommendations follow-through in the
  same change as required by rule 5.

## Reviewer standards

Same contract as the 2026-10-31 review (`docs/reviews/2026-10-31-full-review/map.md`),
restated for readers who do not open it:

1. **Modeling contract** — `js/sim/**` are executable conceptual models:
   real mechanisms (Map lookups, tick math, FIFO cursors), never
   probability fakes; trace/UI narratives consume the components' actual
   messages, never hardcoded stories.
2. **Determinism** — no `Math.random()` / `Date.now()` in `js/sim/**`;
   seeded RNG only; time advances by explicit tick.
3. **Zero runtime dependencies** — vanilla ESM, no framework/bundler/build.
4. **CSP hygiene** — no inline handlers/scripts/styles; external wiring only.
5. **Slim protocols** — `"GET /path"` requests, `"<status> <body>"`
   responses; two-number mini-IPs enter only where they teach.
6. **File-size gates** — prod ≤300, tests/e2e ≤450, HTML ≤550, briefs ≤120;
   at-gate files get a responsibility check, not sympathy.
7. **Process contract** — `slices.yaml` + `storymap.yaml` same-change
   freshness; brief-contract tests pinned; DL/TD register integrity; claim
   vocabulary (`CHECKS:`/`PINS:`/`DOCUMENTS:`); tier vocabulary in ledger
   rows (AGENT.md model-tiers amendment, 2026-12-08).
8. **Paydown honesty (this run's standing agenda)** — a register row whose
   named paydown stage landed must show either a `closed:` date or a
   residual `what:` narrowing that matches the landed slice's actual
   scope; notes-field-only adjudications are the TD-11 defect class.

## Findings schema (all step-3 reports follow this exactly)

```yaml
- id: N-xx # chunk number + sequence (e.g. 2-03)
  title: <one line>
  severity: Critical | High | Medium | Low | Praise
  category: logic | code-quality | readability | architecture |
    SOLID | DRY | YAGNI | process | test-contract | documentation
  files: [path:line, ...]
  evidence: <what is actually in the code; quote the load-bearing line(s)>
  impact: <correctness, maintenance, teaching value, future development>
  recommendation: <concrete change>
  deep_dive: <yes/no; if yes, what was escalated and to which model>
```

Severity meaning (unchanged):

- **Critical** — breaks the correctness contract: determinism violation,
  probability-faked mechanism, trace narrative not sourced from real
  messages, stale manifest pinning wrong behavior, CSP-violating inline
  code, register row that claims closed-but-isn't.
- **High** — damages ongoing maintenance, extensibility, or the teaching
  contract's reachability even without an outright correctness break.
- **Medium** — quality/readability debt a maintainer will pay for.
- **Low** — polish. **Praise** — load-bearing work done right worth naming.

## Chunks

| #   | Name                   | Purpose / risk charter                                                                 | Delta surface                  |
| --- | ---------------------- | -------------------------------------------------------------------------------------- | ------------------------------ |
| 1   | Sim paydown surfaces   | Did the R-series sim paydowns hold the contract, or trade one defect class for another | ~1,350 code lines + pins       |
| 2   | Panel paydown surfaces | Teaching surfaces' truth after R3; the e2e split's responsibility discipline           | ~1,100 code lines + specs      |
| 3   | Cross-ledger integrity | The process ledgers the paydowns claimed against — rows, ticks, manifests, guards      | registers + manifests + guards |

### Chunk 1 — Sim paydown surfaces

- Files (current line counts): `trace-helpers.js` (214), `trace-stage6.js`
  (263), `trace.js` (280), `defaults.js` (17), `addresses.js` (38),
  `registry.js` (71), `engine.js` (260), `engine-snapshot.js` (89),
  `cdn-chain.js`, plus the pins built for the paydowns:
  `test/sim/final-hop.test.js` (129), `test/sim/pool-truth.test.js` (74),
  and the sim-side tests those slices touched.
- Charter: R1a's shared `lbEnqueueHop` refusal seam (do both trace machines
  actually share it; are the stage-1..6 refusal shapes still one family);
  R2a's `finalHop` seam (one count surface, both `TOTAL_HOPS` copies gone);
  R2b's one-homes (`addresses.js`, `defaults.js` — zero residual MINI_IP /
  subnetOf / inline-default copies anywhere); R2c's pool-truth schema
  (no consumer left reading the old names); R2d's engine-composed registry
  (sim truth, panel read-side, no network-side re-fake); R2e's snapshot
  assembly (engine at 260 with the shape pin holding). Watch for the
  classic paydown failure mode: the new module is a second home, not the
  only one; the shared helper quietly re-specializes per call site.

### Chunk 2 — Panel paydown surfaces

- Files: `hop-targets.js` (120) + `test/panel/hop-targets.test.js` (238),
  `inspector-state.js` (204), `inspector-source.js` EXCERPT_NOTE mirrors +
  `test/panel/inspector-parity.test.js`, `trace-helpers.js` TRACE_VOCAB
  export + `teaching.js` binding sites + the round-trip pins,
  `journey-log.js` (62) + R3d pure-core tests (`model-dbop`,
  `model-stage5`, `fault-console` READERS/WRITERS), the R5a e2e split
  (`panel-overload.spec.js` 75, `panel-stage-ladder.spec.js` 318,
  `panel-hygiene.spec.js` 77, `panel-helpers.js` 10), `render.js`,
  `compare.js` as touched by B-5-era work.
- Charter: TD-8's class — do the re-labeled mirrors and TRACE_VOCAB
  bindings actually bind (byte-identity, two-directional walk pins), or
  does drift just have a label now; R3c's tuple tables (does
  `pick()` cover every stage/hop the old matrices did); the R5a split
  (three specs by responsibility, or one file's debt spread across
  three); spec helpers not becoming a fourth mirror.

### Chunk 3 — Cross-ledger integrity

- Files: `docs/factory/technical-debt.yaml` (TD-7..TD-11, DL-1..DL-8),
  `docs/factory/slice-metrics.yaml` entries since 2026-10-31 (~14),
  `docs/plans/2026-11-01-*` .. `2026-12-08-*.md` briefs (ticks vs ledger),
  `slices.yaml`, `storymap.yaml`, `AGENTS.md` (model-tiers + PR-handling
  amendments), the guard deltas (`guard-metrics.mjs` entry-to-tick rule,
  model-tiers supervision instrument, `guard-modeling-hygiene.mjs`,
  `guard-no-inline-html.mjs`, `check-pr-notes.mjs`), `scripts/cockpit.mjs`
  (399) instruments comment job.
- Charter: the standing agenda (standards §8) applied row by row —
  TD-8/TD-9/TD-10's named paydown stages (R3a/R3b, R2a/R2b, R5a) landed;
  each row must show closed or a narrowed residual matching what landed;
  DL-7/DL-8's `closed_in` claims point at real changes (guard rule, kit PR
  - brief amendment); ledger entries' telemetry/tier fields follow the
    2026-12-08 model-tiers rule; manifest story-refs still resolve and pin
    their own stories' behavior; briefs ≤120 lines, ticks complete; the new
    guards actually bite (each has a negative-path proof or a run record).

## Phase dispatch plan

- **Step 2 (3 researcher sub-agents, parallel, `explore`):** one per chunk,
  output `briefs/chunk-N-<name>.md` (≤120 lines): file inventory with line
  counts, imports/exports, contract touchpoints, greps run (with counts),
  test pins relevant to the chunk, risk hotspots per the charter. Facts
  only — no judgments, no findings.
- **Step 3 (3 reviewer sub-agents, one per chunk, reviewer tier =
  `opencode-go/qwen3.7-plus`):** each reads `AGENTS.md` + this map + its
  brief + the actual files, verifies the brief against source (brief-vs-code
  mismatch is itself a finding), and produces `reports/chunk-N-<name>.md`
  in the findings schema above, every finding with quoted `file:line`
  evidence. `deep_dive: yes` items with targeted prompts for orchestrator
  dispatch to `opencode-go/gemini-4-argon`.
- **Step 4 (orchestrator):** read all reports, de-duplicate cross-chunk
  findings (premise-first per the triage doctrine), write
  `assessment.md` with the ranked register, then close the run: register
  updates + `recommendations.md` staging fixes as brief-sized slices,
  same change or immediate follow-up.
