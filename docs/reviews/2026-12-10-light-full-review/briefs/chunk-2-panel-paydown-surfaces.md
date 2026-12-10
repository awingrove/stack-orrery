# Chunk 2 brief — panel paydown surfaces (facts only)

Counts via wc -l (all current, under each section's header).

## hop-targets.js (120) — R3c

Header :1-19 DOCUMENTS/CHECKS/PINS; "zero engine knowledge" :2. pick :22-25
`table[hop] ?? fallback`; BROWSER_PAIR :20 ['node-browser','packet-req-left'];
NOTHING :21 [undefined,undefined]. Tables: STAGE1 hops 1-4 :26-31; stage2 5
:33-39; stage3 6 :40-47; stage4 7 :48-56 (dbLane); STAGE5_ASYNC 8 :57-66
(hop 5 hardcoded 'node-webserver' :62 "enqueue, no backend dive");
stage5Sync 8 :67-76 (hop 4 db dive); stage5Table branches on
trace?.asyncJob :77-78; DNS_PRELUDE hops 1-2 :79-82; CDN_HIT hops
{3,4,5,6,9} :85-91; cdnMiss hops 3-9 :92-100 (hop 7 backendCard, hop 8 cdn).
activeHopTarget :101-120: backendCard on targetServer==='10.12' :104; dbLane
on dbOp==='WRITE' :105. Stage 6 :106-114: host-less → stage5Table at hop
:107; cdn → HIT vs MISS :108-110; hosted non-cdn → hop≤2 prelude (NOTHING)
:112, else stage5Table at hop-2 :113. Stages 5→1 :115-119.

## hop-targets.test.js (238) — pins

Describe :17 "the hop mapping is pinned — stage 1..4 chains switch on
targetServer and dbOp, stage-5 async vs sync counter-examples, and stage-6
reuses stage-5 at hop - 2 with the DNS prelude". Standalone it :222: idle
hops light the browser pair on stages 1..5; hosted stage-6 unlit pre-DNS
(probe :216-221). its: :18 stage-1 chain+fallback; :26 stages 2..4
targetServer/dbOp (WRITE vs READ lane counter-example :51-52); :57 stage-5
async/sync hops 4,5,8 (async hop 5 hardcode under 10.12 :83-87); :95 stage-6
host-less identity; :108 prelude + hop 0 [undefined,undefined]; :126 +2
shift; :146 CDN HIT/MISS/PASS (:208-212).

## inspector-state.js (204)

Imports 5 DEFAULT_* from js/sim/defaults.js :12-18 (R2b single home).
formatComponentState :20-24 throws unknown; componentTitle :32-72 derives
from snapshot (PINS :26-31); STATE_BUILDERS :74-204, 10 builders.
network.interfaces :102-106 = snapshot.registry spread (address→role) +
panel-authored 10.2 'Browser (You)' and Crowd rows; CHECKS :91-101 "registry
rows, not a local re-ordering". webserver: serverAddress provenance :121
(R2c); serviceRate key :123. awk: 31 comment / 3 blank / 170 other (=204).

## inspector-source.js (282) / -stage6.js (127) — R3a

Honest header :1-8 "simplified teaching excerpts, NOT the executable truth"
(stage6 :1-6 same); per-entry `file` names the sim home. EXCERPT_NOTE :14
'simplified excerpt — real source:'; rendered by render.js :180 into
#inspector-excerpt (import :6, els :46). COMPONENT_SOURCE :16 =
{...STAGE6_SOURCE, browser..workerqueue} — 10 entries {file, excerpt:true,
code} opening with create* factory. workerqueue mirror :253-281
(js/sim/queue.js) is the substantially simplified one — omits
crashed/redelivery machinery (5-01; October chunk-5 report :12 says drift
"retires in the follow-up fetch-render slice"). webserver elision :148.

## inspector-parity.test.js (76) — parity pins

SELECTABLE_COMPONENTS 10 :13-24; STAGE6_COMPONENTS 3 :25; FACTORY_BY_KEY
:26-37. pinsFor :39-66 on both maps :69-75 — 4 pins each: key parity sorted
:42-44; existsSync resolution :46-50; non-empty code opens with own create*
:52-58; EXCERPT_NOTE non-empty + excerpt:true :60-65. Describe :68.

## TRACE_VOCAB binding — R3b

trace-helpers.js :201-213 Object.freeze, 11 keys (requestToken,
nextChipPrefix, staleTag, refusedCard, skipSuffix, routedToken, idleWorker,
nxCard, dnsAsk, accepted202, workerCommit); mint-site table :189-200.
teaching.js :9 import; 9 `TRACE_VOCAB.` sites (:20,44,50,55,100,118,131,143, 155) — 7 distinct tokens (nextChipPrefix ×3); refusedCard, skipSuffix,
idleWorker, nxCard unbound. Pins (grep TRACE_VOCAB in test/ → only
teaching-vocab.test.js): 6 per-stage walk its :111 (drawer tokens verbatim
in real walk); "every TRACE_VOCAB token is minted verbatim by a real walk"
:132 (fault walks :62-73); "the drawer binds TRACE_VOCAB at every quoted sim
fragment" :147 (source-level, BOUND_IN_DRAWER 7 names :95-103).
Two-directional = :111 drawer→walk + :132/:147 walk→token, token→source.

## journey-log.js (62) + R3d pins

addToJourney dedupe :18-26, cap 20 :14; relabelJourneyRun :33-40 (hop>0
conditioned :28-32); getRunEntries fresh copies :58-62; renderJourney DOM
:42-51. journey-log.test.js describe :25; its :26 dedupe+cap, :52 relabel +
"mints nothing from crowd ticks", :87 fresh copies; header :9 still cites
"e2e-owned (e2e/panel.spec.js)" — renamed by 418fb36. model-dbop.test.js
describe :12 (4 branches incl WRITE_DOWN): :13 never a successful WRITE,
:24 primary+lag, :31 fresh/STALE both ways, :44 unknown → SKIP, :56
stage-4/5 composers via shared seam. fault-console.test.js describe :10;
its :11 registry fields, :67 five-kind flipFault round-trip, :87 warn
treatment, :97 unknown → down, :113 fail-loud setters.

## R5a e2e split

Commit 418fb36 2026-12-04: e2e/{panel.spec.js => panel-stage-ladder.spec.js}
(178-line change, +helpers 10, +overload 75, +hygiene 77) + slices.yaml 33 /
storymap.yaml 30 same commit; panel.spec.js gone. panel-overload (75), 3
tests: queue-depth climbing :11 (boot-render gate PINS :14); single-tick
slim HTTP exchange over 10.1 :45; SERVED card no-NaN tick 0 :67 (header
:3-5 "load, tick stepping, SERVED card"). panel-stage-ladder (318), 7 tests:
custom URL hop-by-hop :16; Stage 2 LB :37; Stage 3 cache :68; Stage 4
database :107; Stage 5 async :170; stage-1 headline :289; journey-log order
:308; composer stays inline (R5a §2 negative). panel-hygiene (77), 4 tests:
legend drawer :10; control titles :34; deep-link ?stage=5&users=30 :56;
unknown ?stage=9 fallback negative :67. panel-helpers.js (10): export
stepHops :8-9; single-consumer helpers stay out (R5a §2 named negative).
Facts: overload mixes slider/load + inspector exchange + SERVED card;
hygiene mixes legend + titles + URL state (per own headers).
panel-stage6.spec.js (304, untouched) keeps 8 tests incl. "should trace
example.com/about with DNS ask + answer hops" :73 — the e2e pin
hop-targets.js :17-19 names.

## render.js / compare.js / manifests / numbers verified

render.js since 2026-10-31: e628d7b (R3a notice), a29c919 (R2c pool truth);
compare.js last commit 4f85f7d (B-5) — outside window; R3c 2f9abcb, R3b
d1d2312. storymap refs name the new files (hop-targets :146, teaching-vocab
:213, inspector-parity :264, fault-console :269, journey-log :274,
model-dbop :279, e2e :80-199 ×8); slices.yaml e2e_specs :148-151, tests
:204-216/:250-256. grep 'panel.spec' storymap 0, slices 0. Verified greps:
TRACE_VOCAB repo-wide 46 (test-side only teaching-vocab); teaching.js 9
sites / 7 tokens; test(: stage6 8, ladder 7, overload 3, hygiene 4;
describe/it: journey-log 4, model-dbop 6, fault-console 6, teaching 4,
teaching-vocab 1+8; awk inspector-state 31/3/170; git since 10-31: render 2,
compare 0, hop-targets 1, teaching 1, journey-log 0.
