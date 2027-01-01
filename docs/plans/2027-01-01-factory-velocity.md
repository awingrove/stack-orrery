# Factory velocity — brief preflight + mechanical close-out (first bite)

Process-contract change from the 2027-01-01 cycle-time audit of the session
logs. Smaller first bite: §2 preflight and §3 close-out only. Batch gate,
work-mix visibility and review-capacity rules stay for a later brief. Kit
docs + app enforcement land in two PRs with reciprocal citations
(cross-repo capture rule). This brief bootstraps the preflight rule: its
Step 1 line records human sign-off and names the Step 2 probe as the
preflight evidence; the rule binds from the next brief.

## Repo rules (bound, hard)

- NEVER weaken a guardrail. `npm run verify` stays the named code gate and
  the CI `build` required check. `verify:docs` is an ADDITIONAL named gate
  for docs-only steps: format:check + lint + unit + guard, no e2e (the
  pre-commit chain, already the hook). Code commits and CI keep full verify.
- Kit carries no runnable code (README Coupling). Automation lands in
  stack-orrery `scripts/`.
- Briefs ≤ 120 lines; ledger entry + tick land same-change (guard-metrics
  DL-7). Ledger `notes` is short structured text ≤ 300 chars; full
  evidence stays in the executor report and session log.
- Cross-repo capture: kit PR and app PR cite each other; neither counts
  done until both land (DEBT-REGISTER.md).

## Boundary contracts (Step 2)

### 1. Brief preflight (kit DESIGN-REVIEW.md, PLAN-FORMAT.md; app AGENTS.md)

- DESIGN-REVIEW pre-briefing checklist gains item 7: premise/observability
  dry-run. Every named counter-example and negative pin is checked against
  the working tree at briefing time: its observation surface exists and
  its premise is true. The pass is recorded in the brief's Step 1 line.
- PLAN-FORMAT gains a "Brief preflight" clause: a FAIL blocks dispatch,
  not the gate; amend the brief and re-sign. NAMED NEGATIVE: R3d's hop-0
  relabel negative (no permitted observation surface,
  `js/panel/journey-log.js` frozen) and R5a's false §2 premise must be
  caught before dispatch; `scripts/preflight-brief.mjs` is the surface.
- `npm run preflight -- <brief>` runs `scripts/preflight-brief.mjs`
  (read-only): resolves backticked step paths, resolves `file::title` refs
  against `test/**` and `e2e/**`, checks each `NAMED NEGATIVE` clause names
  a permitted surface, and checks the Step 1 line records preflight.
  Prints PASS/FAIL per named cause. NAMED NEGATIVE: a preflight that
  edits the brief, or reports PASS with an unresolved contract, is a defect
  (`scripts/preflight-brief.mjs` is the surface).
- `package.json` gains `preflight`; app `AGENTS.md` Step 1 requires its
  pass recorded in the brief before dispatch.

### 2. Mechanical close-out (kit METRICS.md, FACTORY.md Step 7; app side)

- `npm run close-slice -- <sessionID> <entry-id> <brief> --meta <json>`
  runs `scripts/close-slice.mjs`: calls `metrics:extract`, appends one
  ledger entry, ticks Step 3, runs `verify:docs`, commits ledger + brief,
  and writes a PR-body stub to `/tmp/opencode/pr-body-<entry-id>.md`
  validated by `scripts/check-pr-notes.mjs`.
- `--meta` carries slice, name, agent, human_interventions,
  agent_review_rounds, fix_commits, defects_escaped, notes (≤ 300 chars).
  Telemetry fields come from the extractor only; no invented numbers.
- `--dry-run` validates meta, telemetry, stop detection and the PR stub
  without touching the repo. NAMED NEGATIVE: close-out that edits code,
  tests or guards, or that hides an executor STOP instead of failing loud
  and routing to the human gate, is a defect (`scripts/close-slice.mjs`
  is the surface). `--allow-stop` requires meta `human_gate`.
- `scripts/extract-session-metrics.mjs` emits optional advisory
  `cycle_wall_minutes`, `cycle_agent_minutes`, `cycle_gap_minutes` from
  message timestamps. METRICS.md documents them as cycle-time diagnostics:
  advisory, never a success metric, ratchet, gate or verdict; touch,
  rework and session cost stay the headline numbers.
- `package.json` gains `close-slice` and `verify:docs`; app `AGENTS.md`
  and `FACTORY.md` name Step 3's command and the docs-only gate;
  `.github/cockpit-paths.yml` names the two new scripts under protected
  (and the PR names them under "Decisions needed").

## §Tests

- Kit CI: markdown links + YAML examples; no new doc, so the index stays.
- App `npm run verify` green, then `npm run verify:docs` green.
- `preflight-brief` probed against this brief (PASS) and a deliberately
  broken fixture (FAIL names the missing path / unresolved negative).
- `close-slice --dry-run` probed with the bootstrap meta: PR stub passes
  `check-pr-notes.mjs`, zero repo mutations (git status clean after).
- Failing-witnessed-first evidence recorded in the session log before green.

## Manifests same-change

- `docs/factory/slice-metrics.yaml` gains entry
  `FACTORY-VELOCITY-PREFLIGHT-CLOSEOUT` (slice `SHELL`), fully ticked brief.
- `slices.yaml` / `storymap.yaml`: no new ids; new scripts ride `scripts/**`
  and `docs/**` allowlist entries.
- Kit docs changed: `DESIGN-REVIEW.md`, `PLAN-FORMAT.md`, `FACTORY.md`,
  `METRICS.md`. App files changed: `AGENTS.md`, `FACTORY.md`, `package.json`,
  `.github/cockpit-paths.yml`, `scripts/preflight-brief.mjs`,
  `scripts/close-slice.mjs`, `scripts/extract-session-metrics.mjs`.

## Ticks

- [x] Step 1 (Lead session): human design sign-off 2027-01-01 (recommended
      decisions accepted; preflight bootstrapped by the Step 2 probe),
      brief committed, gate green.
- [x] Step 2 (Executor sub-agent): cold implementation in both repos;
      `npm run verify` green on the app side, kit link/YAML check green,
      probes recorded, tick and commit.
- [ ] Step 3 (Lead session): `npm run close-slice` telemetry
      `FACTORY-VELOCITY-PREFLIGHT-CLOSEOUT`, tick, commit, two PRs with
      reciprocal citations.
