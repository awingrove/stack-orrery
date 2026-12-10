# Chunk 3 — Cross-ledger integrity (reviewer report)

- **Chunk:** 3 · **Date:** 2026-12-10 · **Reviewer:** opencode-go/qwen3.7-plus
- **Files opened:** technical-debt.yaml, slice-metrics.yaml, map.md,
  chunk-3 brief, recommendations.md, R2a/R2b/R3a/R3b/R6a/R3d briefs,
  guard-metrics.mjs, cockpit.mjs, guard-all.mjs, guard-story-refs.mjs,
  guard-{determinism,modeling-hygiene,no-inline-html}.mjs, check-pr-notes.mjs,
  guard-file-size.mjs, inspector-source.js, package.json

## Brief verification

Brief claims matched source in every verified dimension. 456 story-refs
green, 16/16 briefs ticked + ≤120 lines (spot-checked R2a:119, R3d:118,
R5a:90, MODEL-TIERS:97, STE:99), 16 entries with telemetry, 15 predate
tier rule. No brief-vs-code mismatches.

---

## Findings

```yaml
- id: 3-01
  title: TD-9 register row is closed but shown open (no narrowing clause)
  severity: High
  category: process
  files: [docs/factory/technical-debt.yaml:82, docs/factory/technical-debt.yaml:97]
  evidence: >-
    TD-9 where-field names seven duplication sites: TOTAL_HOPS ×2,
    MINI_IP ×7+1 inline, subnetOf ×2, address defaults ×3, panel fallbacks ×11,
    serviceRatePerTick drift. All are paid: TOTAL_HOPS deleted (panel.js:36
    comment: "local TOTAL_HOPS / totalHopsFor / traceFinalHop tables are
    gone"); MINI_IP imports from addresses.js:22 at 8 sites; subnetOf from
    addresses.js:30; defaults.js:13-17 is the one home for all five numbers;
    inspector-state.js:11 confirms "former serviceRatePerTick key is gone".
    what-field (line 97) still reads "agree by copy-paste" — no narrowing.
  impact: Register row shown open for a paid debt misleads a reader.
  recommendation: >-
    Close TD-9 with closed: 2026-12-10 and note naming R2a+R2b+R2c.
    inspector-source-stage6.js:66/71 bare subnetOf calls are excerpt code
    strings, not live duplication (EXCERPT_NOTE label covers them).
  deep_dive: no
```

```yaml
- id: 3-02
  title: TD-8 what-field lacks narrowing after R3a/R3b landed
  severity: Medium
  category: process
  files: [docs/factory/technical-debt.yaml:50, docs/plans/2026-11-02-r3a-mirror-labels.md:20]
  evidence: >-
    R3a landed EXCERPT_NOTE (inspector-source.js:14) + per-entry excerpt:true
    (:20-255) + structural parity test (10 components). R3b landed TRACE_VOCAB
    (trace-helpers.js:201, frozen 11-token map) + teaching.js binding (:9-155).
    Label + vocab drift vectors are closed. Option c (fetch-render) deferred
    (R3a brief :4-7). what-field (line 60) still reads "no test compares
    mirror text to sim source or prose fragments to emitted frames" — no
    narrowing clause.
  impact: Notes-field-only adjudication class (map §8).
  recommendation: >-
    Narrow what-field: label + vocab drift closed (R3a/R3b); mirror-code
    drift (option c) remains open.
  deep_dive: no
```

```yaml
- id: 3-03
  title: TD-11 names paydown stage R6b with no brief and a decline record
  severity: Low
  category: process
  files: [docs/factory/technical-debt.yaml:144, docs/factory/slice-metrics.yaml:1491]
  evidence: >-
    TD-11 paydown-field names "Stage R6b". No R6b brief in docs/plans/
    (16 briefs, none R6b). STE-LEARNINGS-CAPTURE entry records
    "considered-and-declined ... (the R6b concept, pre-rule)" in notes.
    what-field has no narrowing reflecting the decline.
  impact: Open row for a declined stage misleads a register scanner.
  recommendation: >-
    Close TD-11 with note explaining R6b decline, or narrow what-field to
    note decline + unfunded status.
  deep_dive: no
```

```yaml
- id: 3-04
  title: TD-10 residual honest; cockpit.mjs at 399/400 (one line from gate)
  severity: Low
  category: process
  files: [docs/factory/technical-debt.yaml:113, scripts/cockpit.mjs:399]
  evidence: >-
    what-field (line 127) correctly notes panel.spec paid (R5a split verified:
    e2e/panel-overload.spec.js:75, panel-stage-ladder.spec.js:318,
    panel-hygiene.spec.js:77, panel-helpers.js:10). Current counts: viewport.js
    300/300, canvas.css 299/300, panel.html 549/550, engine.js 260/300,
    trace.js 280/300, inspector-state.js 204/300. cockpit.mjs 399/400.
  impact: Residual pressure real (viewport at cap, cockpit one line from gate).
  recommendation: No action on TD-10 (row honest). Note cockpit pressure.
  deep_dive: no
```

```yaml
- id: 3-05
  title: TD-7 residual real but small (4 lines >100 chars)
  severity: Low
  category: process
  files: [docs/factory/technical-debt.yaml:21, js/panel/inspector-source.js]
  evidence: >-
    what-field (line 30) narrowed: "PARTIALLY PAID (R6a-guard-hygiene-suite):
    scripts/ joined the file-size scan set at a 400-line cap" — matches
    guard-file-size.mjs:15 (`scripts: 400`). Residual "prod lines over
    100-char": inspector-source.js has 4 lines >100 (all template literals,
    hard to wrap). Comment-thin (6.3% vs 26.8% median) real but file is 282
    lines (under 300 cap).
  impact: what-field honestly narrowed. Residual minimal.
  recommendation: No action. Row honest.
  deep_dive: no
```

```yaml
- id: 3-06
  title: DL-7 closure verified (entry-to-tick rule bites)
  severity: Praise
  category: process
  files: [scripts/guard-metrics.mjs:78, docs/factory/technical-debt.yaml:397]
  evidence: >-
    closed_in (line 397) names guard-metrics.mjs entry-to-tick rule. Verified
    at :78-81: `} else if (/^\s*- \[ \] /m.test(...)) { errors.push(...) }`.
    Same-change capture (79fb691). Rule bites.
  impact: DL-7 defect class mechanically prevented.
  recommendation: Praise same-change capture discipline.
  deep_dive: no
```

```yaml
- id: 3-07
  title: DL-8 closure verified this-repo side; cross-repo unverifiable
  severity: Low
  category: process
  files: [docs/plans/2026-12-03-r3d-panel-pure-core-tests.md:68]
  evidence: >-
    closed_in (line 432) names "Cross-repo pair — factory-kit#11 + R3d brief
    amendment". R3d brief :68-70 verified: "NAMED NEGATIVE (amended
    2026-12-04): the relabel is hop > 0-conditioned (journey-log.js:35)".
    Reframed negative is observable. factory-kit#11 cross-repo, unverifiable.
  impact: This-repo side closed. Cross-repo side documented.
  recommendation: No action. Closure honest.
  deep_dive: no
```

```yaml
- id: 3-08
  title: Cockpit tier supervision is prose-only (review signal, not gate)
  severity: Medium
  category: architecture
  files: [scripts/cockpit.mjs:310]
  evidence: >-
    Tier supervision at :310-322 flags "lead and executor on same model"
    (:310-312) and "reserved without human decision" (:314-320). Flags appear
    in PR comment (supervisionMd :343), not as hard gate. cockpit.mjs does
    not exit non-zero on tier deviations. Supervision is prose-only.
  impact: >-
    Tier deviation visible in PR comment but does not block merge. AGENTS.md
    tier vocabulary enforced by guard-metrics (accepts classes) but not
    semantics (reserved requires human decision).
  recommendation: >-
    If tier semantics should be enforced, add hard gate to guard-metrics.mjs.
    Currently prose-only; document status.
  deep_dive: no
```

```yaml
- id: 3-09
  title: Guards added since Oct 31 all bite (negative-path proofs verified)
  severity: Praise
  category: process
  files:
    [
      scripts/guard-determinism.mjs,
      scripts/guard-modeling-hygiene.mjs,
      scripts/guard-no-inline-html.mjs,
      scripts/check-pr-notes.mjs,
    ]
  evidence: >-
    Five guards added/modified: guard-determinism (fires on Math.random,
    probe verified), guard-modeling-hygiene (fires on dotted-quad, probe
    verified), guard-no-inline-html (fires on <script> without module +
    inline handler, probe verified), check-pr-notes (fires on empty PR_BODY,
    probe verified), guard-metrics entry-to-tick (:78-81, code verified).
    All wired into guard-all.mjs → npm run verify.
  impact: Repo immune system strengthened.
  recommendation: Praise guard hygiene discipline.
  deep_dive: no
```

```yaml
- id: 3-10
  title: slice-metrics tier semantics correct (pre-tier entries use old vocab)
  severity: Praise
  category: process
  files: [docs/factory/slice-metrics.yaml:1491, scripts/guard-metrics.mjs:39]
  evidence: >-
    16 entries since Oct 31, all with telemetry. 15 predate 2026-12-08 tier
    rule, use `agent: cheap`. guard-metrics:39-41 accepts both old + new
    (AGENT_CLASSES: cheap/frontier/human/worker/strong/reserved). STE-LEARNINGS
    uses `agent_model: opencode/mimo-v2.6-flash-free` (free Worker variant)
    but records `agent: cheap` (predates rule). MODEL-TIERS is first under
    tier vocab (`agent: worker`). Transition correct.
  impact: Ledger tier semantics honest.
  recommendation: Praise tier transition discipline.
  deep_dive: no
```

```yaml
- id: 3-11
  title: Manifests fresh (456 story-refs green, guard wired into verify)
  severity: Praise
  category: process
  files: [slices.yaml:315, storymap.yaml:573, scripts/guard-all.mjs:7]
  evidence: >-
    slices.yaml + storymap.yaml changed in 15 commits since Oct 31.
    guard-story-refs: "OK (456 refs — 332 unit, 124 e2e — all resolve)".
    Guard wired into guard-all.mjs:7 → npm run guard → npm run verify.
  impact: Manifest freshness mechanically enforced.
  recommendation: Praise manifest discipline.
  deep_dive: no
```

```yaml
- id: 3-12
  title: Briefs ≤120 lines, all ticked (16 briefs since 2026-11-01)
  severity: Praise
  category: process
  files: [docs/plans/2026-11-02-r2a-finalhop-seam.md:119]
  evidence: >-
    16 briefs, all ≤120 (spot-checked R2a:119, R3d:118, R5a:90,
    MODEL-TIERS:97, STE:99). All fully ticked (0 unticked). guard-plan-ticks
    enforces ≤120 limit + ticked-to-work discipline.
  impact: Brief discipline mechanically enforced.
  recommendation: Praise brief discipline.
  deep_dive: no
```

---

## Verification

Ran: guard-story-refs (456 refs green), guard-file-size (138 files pass),
guard-determinism (26 files clean), guard-modeling-hygiene (26 files clean).
Probed: guard-determinism with Math.random() fixture (exits 1),
guard-modeling-hygiene with dotted-quad (exits 1), guard-no-inline-html
with <script> + inline handler (exits 1), check-pr-notes with empty PR_BODY
(exits 1). Read: guard-metrics:78-81 (entry-to-tick), cockpit:310-322
(prose-only confirmed), R3d:68-70 (DL-8 amendment present). Grepped: TD-9
paydown (all 7 sites unified), TD-7 residual (4 lines >100 in inspector-source.js),
TD-10 residual (viewport 300/300, canvas.css 299/300, panel.html 549/550,
cockpit 399/400).
