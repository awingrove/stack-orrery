# Chunk 1 brief — Sim paydown surfaces (facts only, 2026-12-10)

## Inventory (wc -l; imports; exports)

- trace-helpers.js (214). No imports. Exports the hop helpers (drainUntilYou,
  serveCacheSuffix, backendFor, serveInto, finishTo, lbEnqueuedFrame :54,
  lbRefusedFrame :60, workerTailFrame, dbHopFrame) plus lbEnqueueHop :82,
  finalHop :170, TRACE_VOCAB :201 (frozen; chunk 2).
- trace.js (280). Imports: createStage6Trace :17, trace-helpers :18-19
  (backendFor, drainUntilYou, finishTo, serveInto). Exports createTraceMachine
  :23; stage 6 delegates :45-64.
- trace-stage6.js (263). Imports: createCdnChain :37; 9 trace-helpers :38-48
  (incl. lbEnqueueHop, finalHop); subnetOf (addresses) :50. Exports
  createStage6Trace :52.
- cdn-chain.js (222). Imports: trace-helpers :45 (drainUntilYou, backendFor,
  finishTo, lbEnqueueHop); routeIdFor :46. Exports createCdnChain :48.
- defaults.js (17). No imports; five DEFAULT_* exports :13-17 (TTL 10, DNS TTL
  300, lag 3, job duration 2, service rate 4).
- addresses.js (38). No imports. Exports MINI_IP :22 (/^\d+\.\d+$/),
  assertMiniIp :24, subnetOf :30, ROUTER_LEFT_ADDRESS '10.65' :36,
  ROUTER_RIGHT_ADDRESS '20.254' :37, CDN_ADDRESS '20.1' :38.
- registry.js (71). No imports. Exports buildRegistry :64 (SOLO_ROWS /
  POOL_ROWS / LADDER_ROWS, stage 2-6 families).
- engine.js (260). Imports :17-31 incl. defaults :29, addresses :30,
  buildEngineSnapshot :31. Exports createEngine :33; snapshot() delegates
  :237-258; traceHop delegates :205-213.
- engine-snapshot.js (89). Imports buildRegistry :13; exports
  buildEngineSnapshot :15; builds `registry:` at :49 (engine does not pass
  the registry). cdn.js lookup {status:'HIT', body} :67 / {status:'MISS'} :70.

## Shared-helper call sites (re-specialization check surface)

lbEnqueueHop — 3 call sites: trace.js:158 (stage 2-5 LB hop; serverAddress, lb,
bumpTick, onRefusal), trace-stage6.js:146 (chainStep s5===2; same args), cdn-
chain.js:190 (chain hop 6; serverAddress: lb.address, **bumpTick: getTick**,
onRefusal; tick contract in cdn-chain.js:37-39 — one bump per run). finalHop
— 2 sim call sites: trace.js:100 (hops.finalHop(stage, trace)), trace-
stage6.js:198 (finalHop(6, trace)). Panel importers: model.js:9, panel.js:21,
model-stage6.js:11 (chunk 2).

## Residual per-machine logic (facts)

- trace.js keeps its own stage-1 deliver-hop refusal branch inline :115-138;
  the refusal frame literal mints at :135. Grep "connection refused" js/: sim
  mint sites are trace.js:135, trace-helpers.js:61 (lbRefusedFrame), :205
  (TRACE_VOCAB.refusedCard).
- Stage-6 freshTrace (trace-stage6.js:101-129) duplicates trace.js's field
  block; comment :121-126 documents `refused` parity, shared factory out of
  scope. cdn-chain.js:72-83 local serve() is a superset of serveInto; comment
  :68-71 documents the delta (cacheStatus, dbOp, dbStale, asyncJob).

## One-homes residuals (verified greps)

- MINI_IP: single literal home addresses.js:22. 12 sim files import it
  (webserver-helpers, browser-seat, browser, cache, cdn, database, dns, engine,
  loadbalancer, network, queue, router). No `const MINI_IP` declaration outside
  addresses.js.
- subnetOf: single home addresses.js:30; sim consumers router.js :15/:77-78 and
  trace-stage6.js :50/:240 import it. One js/panel occurrence: inspector-
  source-stage6.js:66/:71 — inside excerpt code-strings (no imports in that
  file; chunk 2 surface).
- Inline default literals in js/sim/** outside the homes (count 4):
  engine.js:43 `replicationLagTicks = 3`, engine.js:48 `jobDurationTicks = 2`,
  engine.js:55 `edgeTtlTicks = 10`, webserver.js:38 `serviceRate = 4`.
  engine.js:36/:41/:50 read the DEFAULT_* imports; engine.js also holds per-
  stage address defaults :38-49 ('10.1'...'10.60'). registry.js :52-57
  hardcodes the stage-6 seat values ('10.60','10.65','20.254','20.1') as row
  data.
- js/panel: model-dbop.js:10 holds `lag = 3`; inspector-state.js and
  stage6-registry.js read the DEFAULT_* homes; inspector-source.js and
  inspector-source-stage6.js carry inline literals inside excerpt code-strings
  (teaching mirrors).
- defaults.js importers (12 files): sim — cache, cdn, database, dns, engine,
  queue; panel — inspector-state, model, model-stage5-chain, panel,
  stage6-registry, teaching.

## Pins (paydown → pin file → titles)

- R1a shared lbEnqueueHop → test/sim/engine.test.js:159 (DL-3 counter-example:
  all-down stage-6 aborts at the LB hop, no [object Object], no phantom chain),
  :186 (refusal frame byte-identical to stage-2's), :207 (one-down narrates the
  crossed seat); test/sim/final-hop.test.js:72 (engine walks: refusals at their
  shape's own hop 3/4/6).
- R2a finalHop seam → test/sim/final-hop.test.js:10 (shape matrix: stages
  1..5 nominal + refusal; stage-6 refusal 3/4/6, nx 2, HIT 6, MISS 9, host 9,
  host-less 8, null trace nominal), :49 (refusal total ≠ served ladder).
- R2b one-homes → test/sim/defaults.test.js:35/:46/:67/:75 (teaching numbers;
  factories read the homes; router seats = addresses.js exports; assertMiniIp
  - MINI_IP truth table).
- R2c pool truth → test/sim/pool-truth.test.js:9 ('primaryQueue' /
  'primaryFiles'); R2d registry → registry.test.js:8 (stage-table composition +
  stage-6 four-row tail); R2e snapshot extraction → pool-truth.test.js:34 (key
  set contract-stable).
- cdn.lookup {status, body} + ttlRemainingFor → test/sim/cdn.test.js:65.
- TRACE_VOCAB (chunk 2) → test/panel/teaching-vocab.test.js exists (:10).

## Git log --since=2026-10-31 (chunk-1 paths)

d1d2312 R3b TRACE_VOCAB round-trip pin; 8205b0f R2e snapshot extraction;
b2fadd3 R2d registry read-side; a29c919 R2c pool truth; aab28e8 R2b
defaults+addresses homes; 57fac38 R2a reopen (cdn-chain LB hop via shared
helper, hardened stage-6 refusal tree); f1e4b17 R2a finalHop seam;
f3c0d1a R1b micro-truths; 5742b82 R1a LB-hop unification; 34ce37a merge.

## Charter hotspots (locations for the reviewer, no claims)

- Second-home check: both trace machines call the shared helpers; the only
  inline refusal branch left in a machine is trace.js:115-138 (stage-1 deliver
  hop, separate seam from the LB hop).
- Re-specialization check: lbEnqueueHop sites differ in `bumpTick`
  (trace.js/trace-stage6.js pass the engine's bumpTick closure; cdn-
  chain.js:190-195 passes getTick).
- finalHop stage-6 branch keys on trace.refused/cdn/nx/edgeStatus/host (trace-
  helpers.js:170-179); unknown stage falls back to 4 (:178).

Numbers verified: wc -l (inventory); lbEnqueueHop → 3 call sites;
finalHop → 2 sim + 3 panel importers; MINI_IP js/ → 15 uses, 0 non-home
decls; subnetOf → 1 home + 2 sim importers + 2 excerpt sites;
TOTAL_HOPS / inline defaults / "connection refused" → 2 / 4 / 11;
it( titles → 3+2+4+1+7; git log → 10 commits.
