# Chunk 1 report — Sim paydown surfaces

- **Date:** 2026-12-10
- **Reviewer:** opencode-go/qwen3.7-plus
- **Files opened:** trace-helpers.js, trace.js, trace-stage6.js, cdn-chain.js,
  defaults.js, addresses.js, registry.js, engine.js, engine-snapshot.js,
  cdn.js (:60-89), webserver.js (:30-44), panel.js (:30-49), model.js
  (:8-17), test/sim/final-hop.test.js, pool-truth.test.js, defaults.test.js,
  registry.test.js, engine.test.js (:150-229), cdn.test.js (:58-77),
  map.md, brief.
- **Brief verification:** 27 file:line citations spot-checked against source.
  27 match; 0 mismatches. Line counts match `wc -l` for all 9 inventory
  files.

## Findings

```yaml
- id: 1-01
  title: engine.js constructor defaults bypass defaults.js homes for 2 of 5 values
  severity: Medium
  category: process
  files:
    [
      js/sim/engine.js:43,
      js/sim/engine.js:48,
      js/sim/engine.js:55,
      js/sim/webserver.js:38,
      js/sim/defaults.js:13-17,
    ]
  evidence: |
    engine.js:29 imports DEFAULT_TTL_TICKS, DEFAULT_DNS_TTL_TICKS,
    DEFAULT_SERVICE_RATE — and reads them at :36, :41, :50. But :43
    `replicationLagTicks = 3` (DEFAULT_REPLICATION_LAG_TICKS = 3 at
    defaults.js:15) and :48 `jobDurationTicks = 2`
    (DEFAULT_JOB_DURATION_TICKS = 2 at defaults.js:16) are inline
    literals. engine.js:55 `edgeTtlTicks = 10` has NO DEFAULT_ home at
    all — defaults.js exports no DEFAULT_EDGE_TTL_TICKS. webserver.js:38
    `serviceRate = 4` mirrors DEFAULT_SERVICE_RATE = 4 without importing.
  impact: R2b "one home" paydown is incomplete — 3 of 5 teaching numbers
    have a home a retint must still miss. defaults.test.js:46-61 pins
    component factories, not engine constructor parameters, so the
    inline literals ride untested. A future maintainer changing the lag
    from 3 to 4 must find engine.js:43 by grep, not by following the
    import.
  recommendation: engine.js:43 → `replicationLagTicks =
    DEFAULT_REPLICATION_LAG_TICKS`, :48 → `jobDurationTicks =
    DEFAULT_JOB_DURATION_TICKS`. Add DEFAULT_EDGE_TTL_TICKS = 10 to
    defaults.js and engine.js:55 reads it. webserver.js:38 →
    `serviceRate = DEFAULT_SERVICE_RATE` (it already imports
    DEFAULT_FILES from webserver-helpers.js; the DEFAULT_SERVICE_RATE
    import is one line). Extend defaults.test.js to pin engine
    constructor defaults, not only leaf factories.
  deep_dive: no
```

```yaml
- id: 1-02
  title: registry.js hardcodes stage-6 seat addresses that overlap addresses.js
  severity: Low
  category: architecture
  files: [js/sim/registry.js:52-57, js/sim/addresses.js:36-38]
  evidence: |
    registry.js:53 `{ address: '10.60', role: 'DNS' }`, :54
    `{ address: '10.65', role: 'Router (left)' }`, :55
    `{ address: '20.254', role: 'Router (right)' }`, :56
    `{ address: '20.1', role: 'CDN edge' }`. addresses.js:36-38 exports
    ROUTER_LEFT_ADDRESS = '10.65', ROUTER_RIGHT_ADDRESS = '20.254',
    CDN_ADDRESS = '20.1'. registry.js does not import from addresses.js.
    addresses.js:32-35 documents itself as the topology-seat home but
    does not list registry.js as a consumer.
  impact: A retint of the DNS address (engine.js:49 '10.60', also only
    at registry.js:53) needs edits in two modules. Low — registry rows
    are data, not defaults; the risk is drift, not today's bug.
  recommendation: Either (a) import the three router/cdn seats from
    addresses.js into registry.js, or (b) widen addresses.js's DOCUMENTS
    to name registry.js as a parallel home so the drift is visible.
  deep_dive: no
```

```yaml
- id: 1-03
  title: cdn-chain.js passes a non-bumping getter as `bumpTick` to the shared helper
  severity: Low
  category: code-quality
  files: [js/sim/cdn-chain.js:190-195, js/sim/trace-helpers.js:82-83]
  evidence: |
    cdn-chain.js:193 `bumpTick: getTick` — getTick is the engine's
    `() => tick` getter (no increment). trace-helpers.js:83
    `const atTick = bumpTick();` — the helper's parameter name implies
    every caller bumps. trace.js:158 and trace-stage6.js:146 pass the
    real bumping closure; cdn-chain.js:190 is the odd one out.
    cdn-chain.js:37-39 and :113-114 document the contract (one bump per
    run at hop-3 crossing; the enqueue reads the live tick).
  impact: A reader of lbEnqueueHop's CHECKS (trace-helpers.js:72-81)
    sees no mention of the non-bumping variant. The helper works
    correctly today — the contract is documented at the call site — but
    the parameter name misleads: a future call site copying the helper's
    signature would assume bumping.
  recommendation: Either rename the parameter (`tickFor` or
    `tickSource`) and document that it may or may not bump, or add a
    CHECKS note at trace-helpers.js:82 naming the cdn-chain contract.
  deep_dive: no
```

```yaml
- id: 1-04
  title: refusal-card literal has two sim mint sites plus a TRACE_VOCAB copy
  severity: Low
  category: DRY
  files: [js/sim/trace.js:135, js/sim/trace-helpers.js:61, js/sim/trace-helpers.js:205]
  evidence: |
    trace.js:135 `${trace.from} -> ${serverAddress} | ${trace.request}
    => connection refused (nothing enqueued)` — the stage-1 deliver-hop
    refusal frame. trace-helpers.js:61 lbRefusedFrame mints
    `LB ${serverAddress} -> ${record.to} | ${request} => connection
    refused (nothing enqueued)` — the LB-hop refusal frame.
    trace-helpers.js:205 TRACE_VOCAB.refusedCard = 'connection refused
    (nothing enqueued)'. Three copies of the refusal token.
  impact: The stage-1 site cannot use lbRefusedFrame (different wire
    shape — network deliverToQueue, not lb.enqueue), so the frame
    duplication is architecturally justified. But the trailing token
    'connection refused (nothing enqueued)' is not sourced from
    TRACE_VOCAB.refusedCard at either mint site. A wording change needs
    three edits.
  recommendation: Compose both frames' refusal tails from
    TRACE_VOCAB.refusedCard so the vocab seam is load-bearing for the
    sim machines too, not just the teaching drawer.
  deep_dive: no
```

```yaml
- id: 1-05
  title: shared lbEnqueueHop holds the contract across three call sites
  severity: Praise
  category: architecture
  files:
    [
      js/sim/trace-helpers.js:82-103,
      js/sim/trace.js:158,
      js/sim/trace-stage6.js:146,
      js/sim/cdn-chain.js:190,
    ]
  evidence: |
    trace-helpers.js:82-103 — one implementation, three call sites
    (trace.js:158, trace-stage6.js:146, cdn-chain.js:190). The helper
    reads the LB's live selection state branch by branch: all-down
    returns refused: true and stamps trace.refused, one-down reads
    lb.lastSkip, both-up narrates the plain frame. The CHECKS block at
    :72-81 names each branch with a concrete example string.
  impact: The finding 1-01 defect class (stage-6 re-implementation
    narrating [object Object]) cannot reappear — both machines and the
    CDN chain run one refusal branch. engine.test.js:159 pins all-down,
    :186 pins byte-parity with stage-2, :207 pins one-down. final-
    hop.test.js:72-128 pins the engine walk across all three stage-6
    shapes.
  recommendation: none — load-bearing work done right.
  deep_dive: no
```

```yaml
- id: 1-06
  title: finalHop unifies the hop-count surface with clean shape branches
  severity: Praise
  category: architecture
  files: [js/sim/trace-helpers.js:170-179, test/sim/final-hop.test.js:10-53]
  evidence: |
    trace-helpers.js:148 `const NOMINAL = { 1: 4, 2: 5, 3: 6, 4: 7,
    5: 8, 6: 9 };` — one table. :170-179 finalHop branches: stage 6
    splits on trace.refused/cdn/nx/edgeStatus/host; stages 1-5 refusal
    returns 2 (stage 1) or 3 (stages 2-5); unknown stage falls back to
    4. final-hop.test.js:10 exercises every branch including null-trace
    nominal and refusal-not-equal-served-ladder at :49-53.
  impact: Both trace machines and the panel (model.js:9, used 10 times)
    resolve through one function. The DL-3 counter-example — refusal is
    its own shape, not a renumber — is pinned at :49-53.
  recommendation: none — the seam holds.
  deep_dive: no
```

```yaml
- id: 1-07
  title: engine-snapshot extraction is a clean pure delegation
  severity: Praise
  category: architecture
  files:
    [js/sim/engine-snapshot.js:15-89, js/sim/engine.js:237-258, test/sim/pool-truth.test.js:34-72]
  evidence: |
    engine-snapshot.js:13 `import { buildRegistry } from './registry.js'`
    — the snapshot builds its own registry; engine.js:237-258 passes
    component state but not the registry. pool-truth.test.js:35-67
    pins the full 31-key order; :68-72 walks stages 1 and 2.
  impact: R2e's extraction moved 50+ lines out of engine.js (now at the
    260-line cap) with no shape change. The key-order pin means any
    future key addition or rename must be deliberate.
  recommendation: none — the extraction is the model.
  deep_dive: no
```

## Brief-verification summary

- 27/27 citations match. Zero mismatches.
- The brief's residual flags (inline defaults, stage-1 inline refusal,
  freshTrace duplication, local serve() superset) are all honest — each
  is documented at the code site with a scope-out comment. The inline
  defaults (finding 1-01) are the most actionable: the brief lists them
  as facts but does not note that edgeTtlTicks has no DEFAULT_ home at
  all (a gap, not just a residual).
- TOTAL_HOPS panel copies: confirmed gone. panel.js:36 is a comment
  referencing the old name; model.js:9 imports finalHop from
  trace-helpers.js and uses it 10 times. No live TOTAL_HOPS table in
  js/panel/.
- Determinism: no Math.random() or Date.now() calls in js/sim/**. Two
  comment mentions (users.js:55, rng.js:2) name the ban.
- Mini-IP discipline: one literal home (addresses.js:22), no other
  `const MINI_IP` declaration in js/.
- File sizes: all 9 prod modules ≤ 300 (engine.js 260, webserver.js 300
  at cap). All 4 pin test files ≤ 450.

Verification: re-read all 9 prod modules + 5 test files + cdn.js lookup
shape + panel.js/model.js finalHop consumption. Grep'd TOTAL_HOPS,
Math.random, Date.now, const MINI_IP, connection refused, inline default
literals. wc -l for file sizes. Checked engine.js DEFAULT_* imports vs
inline defaults. Checked all 3 lbEnqueueHop sites and both finalHop
sites.
