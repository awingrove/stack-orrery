# R5a — panel.spec.js three-way split (at-the-gate split, finding 7-01)

Paydown for full-review finding 7-01 (recommendations.md Stage R5a; chunk-10
verdict: one planned split, not an emergency). `e2e/panel.spec.js` sits
EXACTLY at the 450-line gate — zero headroom, so Stage-7 work would force an
unplanned split. Split into the three named responsibility specs; the slice's
real risk is the manifest surface: 29 `e2e: panel::` refs re-point as the
titles move. Test-only refactor: 14 titles move byte-identical, e2e count
stays 65. R5b–R5e follow as their own briefs.

## Repo rules (bound, hard)

- NEVER weaken a guardrail, test, or manifest rule. Test titles are manifest
  ref keys: byte-identical through the move. Each new spec ≤ 450 lines.
  No js/css/html/unit diffs — e2e only.

## Boundary contracts (Step 2)

### 1. The split map (titles byte-identical; membership is the contract)

- NEW `e2e/panel-overload.spec.js` — the load/tick story (3): `should show
queue depth climbing as simulated users increase`; `should step a single
tick and display the slim HTTP exchange over mini-IP 10.1`; `should show
the SERVED card tallying per tick without NaN at tick 0`.
- NEW `e2e/panel-stage-ladder.spec.js` — the per-stage trace story and its
  render (7): `should trace a custom URL hop-by-hop into the browser
viewport and inspect component code`; the four `should switch to Stage
2/3/4/5 …` traces; `should show the stage-1 webserver headline naming
10.1 only`; `should render a full-trace journey log with hop 1/4 to 4/4
in ascending order`.
- NEW `e2e/panel-hygiene.spec.js` — chrome and URL-state (4): `should open
the legend drawer and read the tick = 100 ms mapping and lane labels`;
  `should give every trace, camera, and load control a non-empty title`;
  `should deep-link ?stage=5&users=30 to stage 5 with 30 browsers`; `should
fall back to stage 1 on unknown ?stage=9 without errors`.
- `e2e/panel.spec.js` is DELETED. NAMED NEGATIVE: the gate reports exactly
  65 e2e with every title in exactly one spec — a duplicated or lost title
  (playwright runs duplicates silently) is a defect, not a rounding note.

### 2. NEW e2e/panel-helpers.js (the fault-console-helpers.js pattern)

- DOCUMENTS: header, NO tests inside; the helper set is FROZEN by
  contract: `stepHops(page, hops)` only — the `btn-next-hop` stepper the
  ladder spec's trace tests walk. Amended 2026-12-04 after the lead's
  false premise ("repeats across ladder and hygiene" — the loop is
  ladder-local); human kept the helper and re-gated this section.
- NAMED NEGATIVE (the pattern's boundary): the req-method/url-input
  composer STAYS INLINE in the ladder spec, and any second export needs a
  design-gate revisit — panel-helpers.js is not a kitchen sink.

### 3. Move, don't rewrite (the tests are the contract)

- Bodies change only where `stepHops` replaces the literal loop; every
  assertion, threshold, and comment moves byte-identical. NAMED NEGATIVE:
  a "cleanup" of an assertion text, threshold, or comment during the move
  is out of scope — e.g. the queue-depth threshold stays `>= 5` and the
  boot-render PINS comment stays where its test is.

### 4. Manifests follow their tests (same-change; DL-3)

- The 29 `e2e: panel::<title>` refs re-point per the §1 map:
  `panel::` → `panel-overload::` / `panel-stage-ladder::` /
  `panel-hygiene::`, titles byte-identical (storymap 15 + slices 14).
- slices.yaml PANEL `e2e_specs` claims: `e2e/panel.spec.js` replaced by
  the four new files (three specs + the helper, the
  fault-console-helpers.js claim precedent).
- NAMED NEGATIVE: a ref re-pointed to a spec that does not contain its
  title is exactly the stale-ref defect (DL-3) — every ref follows its own
  test, and `guard-story-refs` resolves the full set at the end.

## §Tests

- e2e refactor only; no new tests, no removed tests, no renamed titles.
  The named gate's e2e stage reports 65 passed with the same 14 panel
  titles under three new spec names. Unit suite untouched (227).

## Manifests same-change

- storymap.yaml + slices.yaml as §4. Nothing else.

## Ticks

- [x] Step 1 (Lead session): human design sign-off 2026-12-04 (test-only
      refactor — no visual pattern, no DESIGN.md amendment; the §1 map and
      the §2 boundary gated with the contracts; §2 amended + re-gated the
      same day after the lead's premise error), commit.
- [x] Step 2 (Executor sub-agent): cold implementation; `npm run verify`
      green; tick and commit.
- [x] Step 3 (Lead session): probe + telemetry `R5A-PANEL-SPEC-SPLIT` +
      tick, commit.
