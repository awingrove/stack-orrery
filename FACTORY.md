# stack-orrery — Factory

This repo is built by the factory. The process contract lives in
[factory-kit](https://github.com/awingrove/factory-kit) — this file only
names this app's instantiation: paths, gate command, stack rules. If the
two disagree, the kit wins and this file is fixed in the same change.

| Contract                            | Kit doc                                                                                   | This app's instance                                         |
| ----------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Process, DoD per slice, human gates | [FACTORY.md](https://github.com/awingrove/factory-kit/blob/main/FACTORY.md)               | this file                                                   |
| Named gates (code / docs-only)      | [FACTORY.md](https://github.com/awingrove/factory-kit/blob/main/FACTORY.md)               | `npm run verify`; `npm run verify:docs` (docs-only, no e2e) |
| Slice manifest grammar + meta-rules | [SLICES.md](https://github.com/awingrove/factory-kit/blob/main/SLICES.md)                 | `slices.yaml` (static-JS flavor, from the kit example)      |
| Briefs, checkbox ticks, cold resume | [PLAN-FORMAT.md](https://github.com/awingrove/factory-kit/blob/main/PLAN-FORMAT.md)       | `docs/plans/`                                               |
| Pre-briefing design review          | [DESIGN-REVIEW.md](https://github.com/awingrove/factory-kit/blob/main/DESIGN-REVIEW.md)   | Step 1 human design gate before code                        |
| Debt register shapes                | [DEBT-REGISTER.md](https://github.com/awingrove/factory-kit/blob/main/DEBT-REGISTER.md)   | `docs/factory/technical-debt.yaml`                          |
| Slice metrics & intervention ledger | [METRICS.md](https://github.com/awingrove/factory-kit/blob/main/METRICS.md)               | `docs/factory/slice-metrics.yaml`                           |
| CHECKS / PINS / DOCUMENTS           | [CLAIM-LANGUAGE.md](https://github.com/awingrove/factory-kit/blob/main/CLAIM-LANGUAGE.md) | guarantee-comments in `js/**`, `test/**`, `e2e/**`          |
| The testing line                    | [TEST-RULES.md](https://github.com/awingrove/factory-kit/blob/main/TEST-RULES.md)         | `e2e/**` against the real static server                     |
| Machine GitHub identity & rulesets  | [AGENT-IDENTITY.md](https://github.com/awingrove/factory-kit/blob/main/AGENT-IDENTITY.md) | `.opencode/plugins/agent-identity.js`                       |
| Design contract format              | [DESIGN.md](https://github.com/awingrove/factory-kit/blob/main/DESIGN.md)                 | `DESIGN.md` (dark-canvas orrery tokens + rules)             |

## App specifics

- **Story map:** `storymap.yaml` — stages are activities, named after the
  system-design primer's scaling ladder (Stage 1 single server shipped;
  Stage 2+ = LB/duplicated servers → cache → DB/replication → queue →
  CDN/failures).
- **The named gate:** `npm run verify` — format:check → lint → unit →
  guard → e2e. CI job `build` runs the same five steps; the ruleset
  `build-must-pass` requires the `build` check (strict/up-to-date).
  `npm run verify:docs` is the ADDITIONAL docs-only gate — format:check →
  lint → unit → guard, no e2e (the pre-commit chain). Full `npm run verify`
  stays the code/CI gate.
- **Brief preflight:** `npm run preflight -- <brief>` runs
  `scripts/preflight-brief.mjs` (lead-side, read-only, PASS/FAIL per named
  cause); a FAIL blocks dispatch, and the PASS is recorded in the brief's
  Step 1 line before dispatch.
- **Step 3 close-out:** `npm run close-slice -- <sessionID> <entry-id> <brief> --meta <json>`
  runs `scripts/close-slice.mjs`: telemetry from
  `npm run metrics:extract -- <sessionID>`, one ledger entry, the Step 3
  tick, `npm run verify:docs`, a commit of ledger + brief, and a PR-body
  stub validated by `scripts/check-pr-notes.mjs`. `--dry-run` validates
  meta, telemetry, STOP detection and the stub with zero repo mutations.
- **Guardrails** (own scripts, kit-derived examples):
  `scripts/guard-plan-ticks.mjs` (ticks evidence files + ≤ 120-line boundary
  brief cap), `guard-debt.mjs` (register schema), `guard-metrics.mjs` (slice
  metrics & intervention ledger on completed briefs), `guard-slices.mjs`
  (manifest meta-rules + file claims), `guard-story-refs.mjs` (test refs
  resolve), `guard-file-size.mjs` (300/450/550-line per-role split triggers),
  `guard-claims.mjs` (strict `CHECKS` / `PINS` / `DOCUMENTS` claim vocabulary)
  — run together by `npm run guard` and on every commit via
  `.githooks/pre-commit` (`npm run prepare`).
- **Sub-agent execution:** the lead session and the executor sub-agent run on
  the Worker tier by default (the tiers are defined in
  [factory-kit FACTORY.md](https://github.com/awingrove/factory-kit/blob/main/FACTORY.md);
  the executor's pin lives in `.opencode/agents/executor.md`). The lead runs
  the human design gate and commits Step 1 (`DESIGN.md` +
  `docs/plans/<feature>.md`, ≤ 120 lines of boundary contracts), then spawns
  the project `executor` subagent to execute Step 2 cold from the brief, and
  finishes Step 3 by extracting session telemetry via
  `npm run metrics:extract -- <sessionID>` into
  `docs/factory/slice-metrics.yaml`. A run on another tier is recorded in the
  ledger; a Reserved run is decided by the human.
- **Human gates & rulesets:** per kit — design-before-code, PR approve +
  merge, plan-mandated findings. Server-side: `human-gates-main`
  (PR + approval, no force-push/delete on main), `agent-cannot-touch-anything`
  (no delete/force-push anywhere), `build-must-pass` — bypass = human only.
