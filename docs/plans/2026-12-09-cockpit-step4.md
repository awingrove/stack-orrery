# Cockpit step 4 — file split, rejections backstop, gate dedupe, link validation

Plan step 4 of the factory-cockpit plan. Four changes, one PR:

1. split `scripts/cockpit.mjs` (399 of 400 guard lines) so the next
   instrument fits;
2. add the Rejections backstop;
3. keep only the latest check run per name in the Gate line;
4. `scripts/check-pr-notes.mjs` validates the review path's file pointers,
   which kit PR-NOTES.md ("Mechanical shape") already specifies.

## Repo rules (bound, hard)

- NEVER weaken a guardrail, test, threshold, or manifest rule. The cockpit's
  outputs only ever grow more precise; a value today must not become
  "not checked" because of this change.
- The workflow must keep reading only base-branch code. The split does not
  change what the workflow runs: `node scripts/cockpit.mjs --out-dir`.
- No new dependencies. Node built-ins and the runner's `gh` only.
- Probe material lives in a scratch clone under /tmp/opencode and never
  rides along in a commit.

## Boundary contracts (Step 2)

### 1. The split

- `scripts/cockpit.mjs` keeps the entry: input validation, the CLI and
  environment contract, output writing, and the markdown block assembly.
- NEW `scripts/cockpit-lib.mjs` takes the shared machinery: the git helper,
  the settings reader, the glob matcher, diff parsing, the gate reader, test
  churn counting, and the ledger reader with its supervision logic. Export
  named functions; cockpit.mjs imports them. Both files stay under the
  400-line guard.
- `.github/cockpit-paths.yml` protects the new file too.
- NAMED NEGATIVE: the workflow file is untouched. `npm run guard` on the
  base checkout must still pass with the lib file present.

### 2. Gate line dedupe

- The gate reader keeps, per check name, only the run with the most recent
  start time (ties broken by higher id), and reports one line per name.
- NAMED NEGATIVE: a commit whose head has two `build` runs (an older
  in-progress one and a newer successful one) reports only
  `build: success`, once.

### 3. The Rejections backstop

- For the commits between the merge base and the head (`git rev-list`,
  oldest first), read each commit's check runs from the API and count the
  commits whose `build` run concluded failure.
- The block reports the count, the longest run of consecutive failing
  commits, and one line per failing commit with its short sha. Without a
  token the line reads "not checked (no token)" like the Gate line.
- The line is labelled as a backstop: it sees only gate rejections that
  reached CI; local verify runs and declined pushes stay with the session
  extractor.
- NAMED NEGATIVE: a PR where every commit's `build` succeeded reports
  "0 build rejections reached CI", even though the local history contains
  red verify runs that CI never saw.

### 4. Review-path link validation in scripts/check-pr-notes.mjs

- Inside the body's "### Review path" section, every backticked token that
  looks like a repo-relative path (the rule `guard-plan-ticks.mjs` uses:
  no spaces, not starting with http, starts with a dot, ends with a slash,
  or ends in a short file extension) must exist in the repository.
- A pointer that does not exist is a failure line naming the token, with
  the same exit-1 shape as the existing checks.
- Section text other than backticked path tokens is ignored. Tokens that
  look like commands (they contain spaces) are ignored.

## §Tests

- `npm run verify` green.
- Probes recorded in the Step 2 report:
  - gate dedupe on a sha with a repeated check name (PR #51's head has
    several: expect one line per name, the newest conclusion);
  - rejections on PR #51 (whose build succeeded): 0 rejections reported;
  - rejections with no token: the no-token line;
  - link validation: a body whose review path names a real file passes; a
    body naming `docs/plans/no-such-brief.md` fails naming that token; a
    body naming a command token passes; the fail case is then reverted;
  - the lib split: `node scripts/cockpit.mjs --out-dir <tmp>` against a
    real change (PR #49's merge) produces the same four lines it produced
    before the split.

## Ticks

- [x] Step 1 (Lead session): human design sign-off 2026-12-09 (plan step 4
      approved in session), brief committed.
- [x] Step 2 (Executor sub-agent): cold implementation, probes run and
      reported, tick and commit with `npm run verify` green.
- [ ] Step 3 (Lead session): probe against the contracts, telemetry and the
      ledger entry for this brief (class worker), tick, commit.
