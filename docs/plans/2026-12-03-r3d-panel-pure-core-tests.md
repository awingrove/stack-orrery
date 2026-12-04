# R3d — panel pure-core tests: fault-console, journey-log, model-dbop

Paydown for full-review finding 6-07 (#2–4) (recommendations.md Stage R3d;
the gemini deep-dive's priority targets 2–4). Three unit files for the
three panel modules whose real logic has zero unit assertions: the fault
console's reader/writer dispatch, the journey-log store, and the dbOp
sentence (B-6d's WRITE_DOWN branch). Tests-only slice plus one additive
export seam; R4 smalls ride later slices — out of scope.

## Repo rules (bound, hard)

- NEVER weaken a guardrail, test, or manifest rule. Zero runtime deps — no
  jsdom; `environment: 'node'` stays. File sizes: fault-console.js stays ≤
  300; each new test file ≤ 450.

## Boundary contracts (Step 2)

### 1. fault-console.js — additive pure-core exports (the slice's only prod change)

- NEW named exports: `FAULTS`, `flipFault`, `faultStateIn`, `warnKind`.
  Nothing else moves: no extraction, no reorder, the DOM half untouched.
- NAMED NEGATIVE: an export-only diff that changes any behavior is a
  defect — the round-trip pins pass against byte-identical dispatch logic.

### 2. NEW test/panel/fault-console.test.js

- Describe title verbatim: `the fault console reads and writes real
component state — the FAULTS registry per stage, five-kind flipFault
round-trips through the engine setters, and the down-convention default`
- It titles (the pins):
  - `every stage's fault registry entry names the id, switch, chip, card,
and address the rail renders` — FAULTS stages 1..6 exact
    id/switchId/chipId/cardId/serverAddress. Adjudicated 2026-12-04:
    stage 6's dns-dropped entry carries NO serverAddress (B-6f record
    drop) — pin its absence with `not.toHaveProperty('serverAddress')`.
  - `flipFault round-trips all five kinds through the engine's fail-loud
setters and faultStateIn reads the component record back` — real
    `createEngine({stage})` snapshots per kind (down/bypass/primary/worker/
    dropped): flip on → reader true, flip off → reader false.
  - `warn treatment covers bypass and dropped only — down, primary, and
worker keep the danger pair` — NAMED NEGATIVE: `warnKind('down')` is
    false; warn semantics cannot leak onto the danger kinds.
  - `an unknown kind falls through to the down convention keyed on
serverAddress` — NAMED NEGATIVE: a `kind: 'mystery'` fault on `10.1`
    flips via `setServerDown` and reads via the down flag; the console's
    own metadata never decides state, only the snapshot's component record.
  - `the fail-loud setters throw instead of silently mis-flipping` —
    NAMED NEGATIVE: flipping a nonexistent address (or DNS drop on a
    stage with no DNS) throws; a fault is never recorded on the wrong
    component.

### 3. journey-log.js — NO change; the unit file owns the DOM seam

- NEW test/panel/journey-log.test.js installs a minimal
  `globalThis.document` stub (`getElementById` + `createElement`) before
  import. Assertions pin the STORE through `getRunEntries`; the rendered
  `<li>` list is e2e-owned (e2e/panel.spec.js). NAMED NEGATIVE: no
  assertion may treat stub-rendered text as the truth surface.
- Describe title verbatim: `the journey log store keeps runs honest —
consecutive-emission dedupe, the 20-entry cap, run-denominator
relabeling, and compare-tray copies that later trims cannot rewrite`
- It titles:
  - `consecutive identical emissions are dropped and the cap keeps the 20
newest entries` — NAMED NEGATIVE: the same entry re-emitted after a
    different one IS logged (the dedupe is consecutive-only).
  - `relabelRun rewrites one run's hop denominators to the final count and
mints nothing from crowd ticks` — `hop 1/9` → `hop 1/2` on the relabeled
    run only. NAMED NEGATIVE (amended 2026-12-04 after the executor's
    DL-6 stop; DL-8 — the original tick-label pin is unobservable through
    any surface this brief permits): the relabel is `hop > 0`-conditioned
    (journey-log.js:35) — a tick-only run surfaces no store entries
    before or after relabel; mixed runs change only hop entries' labels.
  - `getRunEntries hands out fresh copies that later trims and relabels
cannot rewrite` — capture at completion, then overflow the cap and
    relabel another run: the captured array stays byte-identical and
    hop-ascending (B-5 compare-tray guarantee).

### 4. model-dbop.js — NO change; NEW test/panel/model-dbop.test.js

- Describe title verbatim: `the database-hop sentence is pinned — the four
dbOpSentence branches including the WRITE_DOWN refusal, with the
fresh/stale SELECT ternary pinned both ways`
- It titles:
  - `the WRITE_DOWN branch mints the refusal sentence and never a
successful WRITE` — NAMED NEGATIVE.
  - `the WRITE branch names the primary and the replica lag` — options
    honored, defaults 10.30/10.31/3t.
  - `the SELECT ternary is pinned both ways — fresh vs STALE` — NAMED
    NEGATIVE: `stale: true` and `stale: false` must return different
    strings (a one-way pin lets the other branch rot).
  - `an unknown dbOp falls to the warm-cache SKIP sentence — never empty,
never a throw` — NAMED NEGATIVE (default branch).
  - `the stage-4 and stage-5 trace composers surface the WRITE_DOWN
refusal through the shared seam` — integration through the two
    `dbOpSentence` call sites (js/panel/model.js, js/panel/
    model-stage5-chain.js) with a WRITE_DOWN record.

## §Tests

- Three new unit files only; e2e untouched. The only js/ diff is the §1
  export seam.

## Manifests same-change

- storymap.yaml: three stories under the PANEL task, titles verbatim per
  the three describe titles, each with its `unit: <file>::<describe title>`
  ref. slices.yaml: the same three refs under PANEL's tests list (new
  files ride the existing `test/panel/**` claim glob).

## Ticks

- [x] Step 1 (Lead session): human design sign-off 2026-12-03 (test-only
      slice — no visual pattern, no DESIGN.md amendment; the §1 export
      seam and the journey-log document-stub shape gated with the
      contracts), commit.
- [x] Step 2 (Executor sub-agent): cold implementation; `npm run verify`
      green; tick and commit.
- [ ] Step 3 (Lead session): probe + telemetry `R3D-PANEL-PURE-CORE-TESTS` + tick, commit.
