# Model tiers — tier vocabulary in rules and ledger, plus the supervision instrument

Rules, the ledger and the cockpit record a tier instead of a model. Models
and prices change weekly; the model filling a tier is pinned in one place,
the agent definition `.opencode/agents/executor.md`, and may be swapped
without touching a rule or a past ledger entry. Pairs with the factory-kit
change that defines the tiers (kit FACTORY.md and METRICS.md).

## Repo rules (bound, hard)

- NEVER weaken a guardrail, test, threshold, or manifest rule. The ledger
  guard gains allowed values; it loses none.
- No rule text, ledger class, or cockpit output names a model. The only place
  a model is named is the pin in the executor agent definition and the
  optional telemetry fields of a ledger entry.
- No new dependencies.

## Model tiers (the vocabulary this change adopts)

| Tier     | Strength | Price        | When it is used                                                                                                                                              |
| -------- | -------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Worker   | High     | Low or free  | Default for executors and leads                                                                                                                              |
| Strong   | Higher   | Above Worker | When a Worker run stops at the two-attempt or second-rejection stop, a design gate on a new boundary, or a full-review chunk; the human chooses at that stop |
| Reserved | Highest  | High         | Only on an explicit human decision, recorded in the brief or under "Decisions needed"                                                                        |

A free variant of a Worker model is Worker. Price is read against the pinned
Worker model: Worker is at or below its price, Strong is above it, Reserved
is a model the human marks as reserved.

## Boundary contracts (Step 2)

### 1. scripts/guard-metrics.mjs — the ledger guard

- The `agent` field accepts `worker`, `strong`, `reserved`, `human`, and
  keeps accepting `cheap` and `frontier` for entries recorded before this
  change. Any other value still fails, with the updated list in the message.
- NAMED NEGATIVE: an entry with `agent: frontier` from 2026 stays green; an
  entry with `agent: fast` still fails.

### 2. Rule text: FACTORY.md, AGENTS.md, .opencode/agents/executor.md

- FACTORY.md, the "Sub-agent execution" bullet: replace model names with
  tiers. Lead and executor run on Worker by default; the executor pin lives
  in `.opencode/agents/executor.md`; a run on another tier is recorded in the
  ledger and, for Reserved, decided by the human.
- AGENTS.md: add a short "Model tiers" section holding the table above and
  the price rule, pointing at the kit for the definition. Correct the GitHub
  identity bullet, which says the rulesets carry a human-only bypass: the
  live rulesets grant no bypass to anyone, and the admin switches a ruleset
  off in an emergency.
- .opencode/agents/executor.md: keep the model pin. State in the description
  that this is the Worker-tier executor and that the pinned model may change.
- NAMED NEGATIVE: after the change, none of these three files names a model
  outside the pin line and the ratified fallback list in the executor file.

### 3. The supervision instrument: .github/cockpit-paths.yml and scripts/cockpit.mjs

- .github/cockpit-paths.yml gains `ledger: docs/factory/slice-metrics.yaml`.
- The script reads the ledger from the pull-request head with git show, as
  data, and reads the base version the same way. An entry starts at a line
  of the form two-space indent, dash, `id:`; its `id`, `agent`, `lead_model`
  and `agent_model` values are four-space-indent plain scalars. Anything the
  reader cannot parse makes the instrument report "could not read ledger",
  never a value.
- An entry is "in this pull request" when its id is absent from the base
  version or any of those four values differ from the base version.
- For each entry in this pull request the block reports one line with the
  id, the tier or old class, and up to two flags:
  - "lead and executor on the same model" when `lead_model` and
    `agent_model` are both present and equal;
  - "reserved tier without a recorded human decision" when the class is
    `reserved` and neither the "Decisions needed" section of the pull
    request body nor the entry's brief file at the head contains the word
    "reserved".
- NAMED NEGATIVE: a Worker entry whose lead and executor models are equal
  carries the first flag only. A Reserved entry whose brief contains
  "Reserved" carries neither flag.
- NAMED NEGATIVE: a pull request that does not change the ledger reports
  "no ledger entries in this pull request".

## §Tests

- `npm run verify` green. Probes recorded in the Step 2 report: the guard
  accepts each new value; it rejects `fast`; the script, run against merge
  commit 52be519 (which added the `COCKPIT-CALIBRATION` entry), lists that
  entry and shows its lead and executor on different models; the same run
  against a change with no ledger edit reports no entries.

## Ticks

- [x] Step 1 (Lead session): human design sign-off 2026-12-07 (the cockpit
      plan's model-tier decision and step 6), brief committed.
- [x] Step 2 (Executor sub-agent): cold implementation of the three boundary
      contracts, probes run and reported, tick and commit with `npm run verify`
      green.
- [ ] Step 3 (Lead session): probe against the contracts, telemetry and the
      ledger entry for this brief (class worker), tick, commit.
