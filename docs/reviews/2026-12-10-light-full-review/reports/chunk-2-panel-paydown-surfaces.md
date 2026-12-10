# Chunk 2 — Panel paydown surfaces

- **Date:** 2026-12-10
- **Reviewer:** opencode-go/qwen3.7-plus (reviewer tier)
- **Files opened:**
  - `js/panel/hop-targets.js` (120), `test/panel/hop-targets.test.js` (238)
  - `js/panel/inspector-state.js` (204)
  - `js/panel/inspector-source.js` (282), `-stage6.js` (127),
    `test/panel/inspector-parity.test.js` (76)
  - `js/sim/trace-helpers.js` :189-213 (TRACE_VOCAB export),
    `js/panel/teaching.js` (186), `test/panel/teaching-vocab.test.js` (153)
  - `js/panel/journey-log.js` (62), `test/panel/journey-log.test.js` (115),
    `test/panel/model-dbop.test.js` (148), `test/panel/fault-console.test.js`
    (128)
  - `e2e/panel-overload.spec.js` (75), `e2e/panel-stage-ladder.spec.js`
    (318), `e2e/panel-hygiene.spec.js` (77), `e2e/panel-helpers.js` (10),
    `e2e/panel-stage6.spec.js` (untouched sibling)
  - `js/panel/url-state.js` :9 (live stale ref)
  - `docs/plans/2026-12-03-r3d-panel-pure-core-tests.md` :57 (live stale
    ref), `js/sim/queue.js` (184) for mirror-honesty comparison
- **Brief-verification summary:** brief cites spot-checked against source.
  - hop-targets lines :1-120 match (BROWSER_PAIR :20, NOTHING :21, pick :22,
    tables :26-100, activeHopTarget :101-120). ✓
  - trace-helpers.js :189-213 — mint-site table + `Object.freeze` 11 keys.
    ✓ brief's "11 keys" matches source.
  - teaching.js — brief says 9 sites / 7 tokens. Actual: :20,44,50,55,100,
    118,131,143,155 = 9 sites; tokens requestToken/nextChipPrefix(×3)/
    staleTag/accepted202/workerCommit/dnsAsk/routedToken = 7 distinct. ✓
  - journey-log.js lines 14-62 match. ✓
  - R5a split sizes (75/318/77/10) match source. ✓
  - inspector-state.js wc 204, awk 31/3/170 match brief. ✓
  - **Mismatches:** brief :79-80 says `journey-log.test.js` header :9 cites
    "e2e-owned (e2e/panel.spec.js)" — renamed by 418fb36 — but the brief
    does not flag `js/panel/url-state.js:9` which carries the same stale
    pin (→ 2-04). Brief treats these as noted; I record them as residual
    polish.

## Findings

```yaml
- id: 2-01
  title: TRACE_VOCAB round-trip is genuinely structural, not cosmetic
  severity: Praise
  category: architecture
  files:
    - js/sim/trace-helpers.js:201-213
    - js/panel/teaching.js:9,20,44,50,55,100,118,131,143,155
    - test/panel/teaching-vocab.test.js:111-152
  evidence: >
    teaching.js :9 imports `TRACE_VOCAB` and binds 9 sites with
    `TRACE_VOCAB.<name>(...)` calls — not hand-typed literals (e.g.
    :20 `"${TRACE_VOCAB.requestToken()}"`, :143 dnsAsk).
    teaching-vocab.test.js :111 walks each stage's engine and asserts
    every drawer-quoted token appears verbatim; :132 asserts every
    TRACE_VOCAB token is minted by some real walk (six stages +
    refusal/skip/NX); :147 reads teaching.js source and asserts
    `TRACE_VOCAB.<name>` text at every quoted fragment. The three pins
    form a triangle: drawer source → engine walk → frozen export.
  impact: >
    A machine reword either (a) changes TRACE_VOCAB — the walk pin
    still passes but the binding pin (:147) still passes too because
    teaching.js interpolates the new value; (b) stops using
    TRACE_VOCAB — binding pin reds; (c) mints a new literal that
    disagrees with the frozen export — walk pin reds. Drift cannot
    happen silently.
  recommendation: keep as-is; the triangle is the TD-8 pin.
  deep_dive: no
```

```yaml
- id: 2-02
  title: inspector-parity pins are structural on shape, cosmetic on content
  severity: Medium
  category: test-contract
  files:
    - test/panel/inspector-parity.test.js:39-66
    - js/panel/inspector-source.js:253-281
    - js/sim/queue.js:20-184
  evidence: >
    pinsFor :39-66 checks four properties — key-set parity,
    `existsSync(entry.file)`, code opens with `create*`, EXCERPT_NOTE
    non-empty + excerpt:true. None inspect the code body. The
    workerqueue mirror (inspector-source.js:256-280) is ~25 lines;
    real queue.js is 184 and carries setCrashed/isCrashed/
    redelivered/redeliveredCommits/pendingCount/requeuedJobIds Set /
    mini-IP validation / DEFAULT_JOB_DURATION_TICKS — none appear in
    the mirror. The mirror references undeclared `nextJobId` (:262
    `const jobId = nextJobId++;`) and returns `{ enqueue, step,
    snapshot }` (:279) without defining `snapshot`.
  impact: >
    If queue.js adds a method, pinsFor cannot catch the mirror going
    further stale. EXCERPT_NOTE is the only protection; the excerpt
    string also contains syntactic debris a learner would trip over.
  recommendation: >
    either (a) drop workerqueue from COMPONENT_SOURCE and point
    learners at js/sim/queue.js; or (b) extend pinsFor with a
    content-shape check (assert the mirror mentions each method the
    real snapshot returns). At minimum clean up the undeclared
    nextJobId and missing snapshot in the excerpt string.
  deep_dive: no
```

```yaml
- id: 2-03
  title: stage-5 teaching story names crash/redelivery the excerpt omits
  severity: Low
  category: documentation
  files:
    - js/panel/teaching.js:115-138
    - js/panel/inspector-source.js:253-281
  evidence: >
    teaching.js stage 5 teaches[3] :121 "While the worker is crashed
    (Faults rail), async delivery pauses — jobs wait in the queue, the
    in-flight job re-delivers on restore, and nothing is lost." The
    workerqueue excerpt (inspector-source.js:256-280) shows only FIFO
    queue + step — no setCrashed, no redelivery, no pendingCount. A
    learner who reads the excerpt after the drawer will not find the
    mechanism the drawer just named.
  impact: >
    Low — EXCERPT_NOTE says "simplified excerpt — real source:
    js/sim/queue.js" and the `file:` field is a clickable pointer.
    The simplification is documented; the conflict is that the
    teaching story is specific about the omitted machinery.
  recommendation: >
    extend the workerqueue excerpt with the B-6e setCrashed/isCrashed
    + requeue seam (~10 lines), OR soften teaching.js :121 to a
    forward pointer ("the worker carries its own crash state — read
    js/sim/queue.js").
  deep_dive: no
```

```yaml
- id: 2-04
  title: stale `e2e/panel.spec.js` references survive in live code
  severity: Low
  category: code-quality
  files:
    - test/panel/journey-log.test.js:9
    - js/panel/url-state.js:9
    - docs/plans/2026-12-03-r3d-panel-pure-core-tests.md:57
  evidence: >
    After the R5a split (commit 418fb36 2026-12-04 deleted
    e2e/panel.spec.js), three live files still point at it:
    journey-log.test.js:9 "e2e-owned (e2e/panel.spec.js)";
    url-state.js:9 "Named counter-example (pinned in
    e2e/panel.spec.js): ?stage=9 renders Stage 1"; r3d brief :57
    repeats the journey-log pin. The pins now live in
    e2e/panel-hygiene.spec.js (deep-link + ?stage=9 fallback). Brief
    notes this at :79-80 but the comment updates did not land in R5a.
  impact: >
    A future maintainer follows a broken pointer. Low — grep finds
    the new homes and the brief notes the rename.
  recommendation: >
    update both comments to point at e2e/panel-hygiene.spec.js.
    Same-commit hygiene on any follow-up touching these files.
  deep_dive: no
```

```yaml
- id: 2-05
  title: R5a split is genuinely by responsibility; helper discipline is honest
  severity: Praise
  category: architecture
  files:
    - e2e/panel-overload.spec.js:1-75
    - e2e/panel-stage-ladder.spec.js:1-318
    - e2e/panel-hygiene.spec.js:1-77
    - e2e/panel-helpers.js:1-10
  evidence: >
    Three headers name distinct responsibilities; each body confirms.
    Overload = load/stepping/throughput (queue depth + tick exchange
    + SERVED card). Hygiene = chrome/URL (legend + titles + deep-link
    + ?stage=9 negative). Stage-ladder = per-stage traces (7 tests,
    stages 1-5). panel-helpers.js exports only the generic stepper
    `stepHops` :8-9; the req-method/url-input composer stays inline
    at stage-ladder:122-123 (R5a §2 negative honoured). Only
    stage-ladder consumes stepHops, but it's a generic stepper, not
    a domain composer. Caps restored: overload 75/450, hygiene
    77/450, ladder 318/450.
  impact: Each future addition lands in a recognisable home.
  recommendation: keep as-is; model for future e2e splits.
  deep_dive: no
```

```yaml
- id: 2-06
  title: hop-targets pick() fully covers the old matrices; counter-examples pinned
  severity: Praise
  category: test-contract
  files:
    - js/panel/hop-targets.js:22-120
    - test/panel/hop-targets.test.js:17-238
  evidence: >
    pick() :22-25 is uniform `table[hop] ?? fallback`. Tables
    enumerate every hop the old matrices did — STAGE1_TABLE 4,
    stage2Table 5, stage3Table 6, stage4Table 7, STAGE5_ASYNC_TABLE
    8, stage5SyncTable 8, DNS_PRELUDE 2, CDN_HIT 5 entries
    (3,4,5,6,9), cdnMissTable 7 (3-9). Tests pin counter-examples:
    targetServer 10.12 → 'node-webserver-2' :30-49; dbOp WRITE vs
    READ flips lane :51-52; async hop 5 hardcodes 'node-webserver'
    ignoring 10.12 :83-87 vs sync reading backendCard :88-92;
    stage-6 hop-2 shift :126-144; CDN HIT/MISS/PASS :146-212.
  impact: Single contract surface with pins for every old failure mode.
  recommendation: keep as-is; clean paydown.
  deep_dive: no
```

```yaml
- id: 2-07
  title: stage-5 async hop-5 hardcode is pinned and the teaching story supports it
  severity: Praise
  category: test-contract
  files:
    - js/panel/hop-targets.js:62
    - test/panel/hop-targets.test.js:83-92
    - e2e/panel-stage-ladder.spec.js:214-234
  evidence: >
    hop-targets.js:62 `5: ['node-webserver', 'packet-res-cache']` —
    comment "enqueue, no backend dive". The hop is the webserver's
    enqueue action, not the LB's backend pick (already done at hop
    3). Test :83-87 pins it directly — async hop 5 with targetServer
    10.12 → 'node-webserver' (NOT '-2'); sync counter-example
    :88-92 with same inputs → 'node-webserver-2'. e2e
    stage-ladder:218-225 asserts the hop 4/8 frame names the enqueue
    action; the card lighting 'node-webserver' is consistent.
  impact: Hardcode is pedagogical, pinned on both sides.
  recommendation: keep as-is.
  deep_dive: no
```

## Verification

Beyond the brief I re-read / re-ran:

- grep'd TRACE_VOCAB repo-wide; confirmed teaching.js 9 sites / 7
  tokens; teaching-vocab.test.js is the only test consumer of
  TRACE_VOCAB.
- Read the full workerqueue mirror (inspector-source.js:253-281)
  against the real queue.js (184 lines) to find undeclared `nextJobId`
  and missing `snapshot`, crash/redelivery omission.
- grep'd live `e2e/panel.spec.js` references in js/test/e2e — found
  the stale pins at url-state.js:9 and journey-log.test.js:9 not
  flagged in the brief.
- Confirmed panel-helpers.js single-export discipline and the single
  consumer (stage-ladder); verified the req-method/url-input composer
  stays inline at stage-ladder.spec.js:122-123 (R5a §2 negative
  honoured).
- Cross-referenced teaching.js stage-5 content against the
  workerqueue mirror to surface 2-03 (the teaching-story/excerpt
  conflict on crash/redelivery).
- Did NOT re-run `npm run verify` — reviewer is read-only; gate
  standing is assumed from the lead's acceptance probe.
