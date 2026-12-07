# Cockpit calibration — step 1 (instruments comment job)

First implementation of the factory-cockpit plan. A base-anchored CI job posts
three mechanically computed instruments on every pull request: the named
gate's result on the head commit, protected paths touched, and test churn.
Calibration only: the job is not a required check and has no verdict line.

## Repo rules (bound, hard)

- NEVER weaken a guardrail, test, threshold, or manifest rule.
- NEVER check out, import, or execute pull-request code in the workflow. The
  diff is data.
- NEVER put pull-request-controlled text (title, body, branch name, commit
  messages, file paths) into a `run:` block through expression syntax. Pass it
  through quoted environment variables.
- The workflow runs on the pull_request_target trigger: its file and the
  script come from the base commit, never from the pull request.
- No new dependencies. Node built-ins and the runner's `gh` only.

## Boundary contracts (Step 2)

### 1. NEW .github/cockpit-paths.yml — the settings file

- `protected`: .github/\*\*, .githooks/\*\*, .opencode/\*\*, AGENTS.md,
  FACTORY.md, package.json, playwright.config.js, vitest.config.js,
  eslint.config.js, scripts/cockpit.mjs, scripts/check-pr-notes.mjs,
  scripts/guard-all.mjs, and every scripts/guard-\*.mjs.
- `test_paths`: test/\*\* and e2e/\*\*. `human_login`: awingrove.
- NAMED NEGATIVE: a file under docs/ is never protected.

### 2. NEW scripts/cockpit.mjs — the computation

- Reads only environment variables: PR_NUMBER, PR_BASE_SHA, PR_HEAD_SHA,
  PR_BODY (the pull request body, untrusted), GITHUB_TOKEN (optional),
  GITHUB_REPOSITORY (owner/name).
- Diff base is the git merge base of PR_BASE_SHA and PR_HEAD_SHA, taken with
  rename detection off so a moved protected file shows as a deletion plus an
  addition. Changed paths are read NUL-delimited.
- **Gate:** check runs on PR_HEAD_SHA from the API, each with its conclusion;
  a run still in progress is reported as in progress. Without GITHUB_TOKEN the
  line reads "not checked (no token)".
- **Protected paths:** every changed path matching a `protected` pattern,
  using the base commit's .github/cockpit-paths.yml. A path is NAMED when it
  appears verbatim in the body text between the "Decisions needed" heading and
  the next heading; otherwise it is UNNAMED.
  NAMED NEGATIVE: a body with no such heading reports every protected path as
  UNNAMED.
- **Test churn:** under `test_paths`, files added, modified, and deleted;
  modified and deleted lines that call an assertion; added lines that skip or
  focus a test (`.skip(`, `.only(`, `xit(`, `xdescribe(`); test titles present
  in removed lines and absent from added lines.
  NAMED NEGATIVE: an assertion moved between files with no other change
  reports equal removed and added counts, not a loosened test.
- Output: a markdown block and a JSON object with the same values, written to
  the directory given by `--out-dir`. Every path in the markdown sits in a
  code span with backticks escaped.
- Exit 0 when the block was written. Exit 2 with one line on stderr when an
  input cannot be read. Under 300 lines.

### 3. NEW .github/workflows/cockpit.yml — the job

- Trigger pull_request_target with types opened, synchronize, reopened,
  edited. Skip unless the head repository is this repository.
- Permissions: contents read, pull-requests write, checks write; nothing else.
- Concurrency group per pull request number, cancel in progress. Timeout
  10 minutes. Every action pinned to a commit SHA.
- Check out PR_BASE_SHA with full history and credentials not persisted. Fetch
  refs/pull/N/head, and stop with an instrument-error message if it does not
  resolve to PR_HEAD_SHA.
- Run the script from the base checkout. Upsert ONE comment containing
  factory-cockpit in an HTML comment marker, and write the same block to the
  job summary. An instrument error is posted as "instrument error", never as
  a green-looking block.

## §Tests

- `npm run verify` green. The script is proven by probes recorded in Step 2's
  report: a past change that touched a protected path reports it; the same
  change with a body naming that path reports it NAMED; a past change with no
  protected path reports none; the equal-count assertion move reports equal
  counts; a missing token reports the no-token line.

## Ticks

- [x] Step 1 (Lead session): human design sign-off 2026-12-07 (the cockpit
      plan was reviewed and approved in session; step 1 dispatch instructed),
      brief committed.
- [ ] Step 2 (Executor sub-agent): cold implementation of the three boundary
      contracts, probes run and reported, tick and commit with `npm run verify`
      green.
- [ ] Step 3 (Lead session): probe the workflow against the plan's constraint
      list, telemetry and ledger entry, tick, commit.
