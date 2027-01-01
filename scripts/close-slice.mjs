// close-slice — mechanical Step 3 close-out (kit FACTORY.md Step 7 Record,
// METRICS.md; app AGENTS.md Step 3). Telemetry comes from `metrics:extract`
// only; meta carries the human/lead counts. An executor STOP routes to the
// human gate. Edits only the ledger and the brief's Step 3 tick — never code,
// tests or guards.
//
// Usage: node scripts/close-slice.mjs <sessionID> <entry-id> <brief> --meta <json> [--dry-run] [--allow-stop]
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, stringify } from 'yaml';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LEDGER = 'docs/factory/slice-metrics.yaml';
const PR_BODY_DIR = '/tmp/opencode';
const USAGE =
  'Usage: node scripts/close-slice.mjs <sessionID> <entry-id> <brief> --meta <json> [--dry-run] [--allow-stop]';

const META_REQUIRED = [
  'slice',
  'name',
  'agent',
  'human_interventions',
  'agent_review_rounds',
  'fix_commits',
  'defects_escaped',
  'notes',
];
const META_COUNTERS = [
  'human_interventions',
  'agent_review_rounds',
  'fix_commits',
  'defects_escaped',
];
const TELEMETRY_NUMBERS = [
  'tokens_input',
  'tokens_output',
  'tokens_reasoning',
  'tokens_cache_read',
  'cost_usd',
  'guardrail_failures',
];
const CYCLE_FIELDS = ['cycle_wall_minutes', 'cycle_agent_minutes', 'cycle_gap_minutes'];

function fail(message) {
  console.error(`close-slice: ${message}`);
  process.exit(1);
}

function scalar(value) {
  return stringify(String(value).replace(/\s+/g, ' ').trim(), { lineWidth: 0 }).trimEnd();
}

function folded(text, indent = 6, width = 76) {
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.map((l) => `${' '.repeat(indent)}${l}`).join('\n');
}

function parseArgs(argv) {
  const positional = [];
  let metaPath = null;
  let dryRun = false;
  let allowStop = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') dryRun = true;
    else if (arg === '--allow-stop') allowStop = true;
    else if (arg === '--meta') {
      metaPath = argv[++i];
      if (!metaPath) fail(`--meta needs a JSON file path. ${USAGE}`);
    } else if (arg.startsWith('-')) fail(`unknown option \`${arg}\`. ${USAGE}`);
    else positional.push(arg);
  }
  if (positional.length !== 3 || !metaPath) fail(USAGE);
  return {
    sessionID: positional[0],
    entryId: positional[1],
    brief: positional[2],
    metaPath,
    dryRun,
    allowStop,
  };
}

const { sessionID, entryId, brief, metaPath, dryRun, allowStop } = parseArgs(process.argv.slice(2));
if (!/^[A-Za-z0-9._-]+$/.test(entryId))
  fail(`entry-id \`${entryId}\` is not a safe file/ledger id.`);
if (!existsSync(brief)) fail(`brief \`${brief}\` does not exist.`);
if (!existsSync(LEDGER)) fail(`ledger \`${LEDGER}\` does not exist.`);
if (!existsSync(join(ROOT, 'scripts', 'check-pr-notes.mjs'))) {
  fail('scripts/check-pr-notes.mjs is missing — PR-body stub cannot be validated.');
}
const briefText = readFileSync(brief, 'utf8');
if (!/^\s*- \[ \] Step 3\b/m.test(briefText))
  fail(`brief \`${brief}\` has no unticked Step 3 line.`);

const ledgerText = readFileSync(LEDGER, 'utf8');
const existing = parse(ledgerText);
if ((existing?.entries ?? []).some((e) => e?.id === entryId)) {
  fail(`ledger already has entry \`${entryId}\` — duplicate id.`);
}

// --meta: a JSON file path (or a literal JSON object).
let meta;
try {
  const raw = metaPath.trim().startsWith('{') ? metaPath : readFileSync(metaPath, 'utf8');
  meta = JSON.parse(raw);
} catch (error) {
  fail(`cannot read --meta \`${metaPath}\`: ${error.message}`);
}
if (!meta || typeof meta !== 'object' || Array.isArray(meta)) fail('--meta must be a JSON object.');
const metaCauses = [];
for (const key of META_REQUIRED) {
  if (meta[key] === undefined || meta[key] === null || meta[key] === '') {
    metaCauses.push(`missing required meta key \`${key}\``);
  }
}
for (const key of META_COUNTERS) {
  if (meta[key] !== undefined && (!Number.isInteger(meta[key]) || meta[key] < 0)) {
    metaCauses.push(`meta \`${key}\` must be an integer ≥ 0, got ${meta[key]}`);
  }
}
if (typeof meta.notes === 'string' && meta.notes.length > 300) {
  metaCauses.push(
    `meta \`notes\` is ${meta.notes.length} chars (> 300) — full evidence stays in the executor report/session log`,
  );
}
if (meta.notes !== undefined && typeof meta.notes !== 'string')
  metaCauses.push('meta `notes` must be a string.');
for (const key of ['name', 'agent']) {
  if (meta[key] !== undefined && (typeof meta[key] !== 'string' || !meta[key].trim())) {
    metaCauses.push(`meta \`${key}\` must be a non-empty string.`);
  }
}
if (
  meta.slice !== undefined &&
  !(
    typeof meta.slice === 'string' ||
    (Array.isArray(meta.slice) && meta.slice.every((s) => typeof s === 'string'))
  )
) {
  metaCauses.push('meta `slice` must be a string or a list of strings.');
}
if (meta.lead_model !== undefined && typeof meta.lead_model !== 'string')
  metaCauses.push('meta `lead_model` must be a string.');
if (meta.human_gate !== undefined && typeof meta.human_gate !== 'string')
  metaCauses.push('meta `human_gate` must be a string.');
if (metaCauses.length > 0) {
  for (const cause of metaCauses) console.error(`close-slice: ${cause}`);
  process.exit(1);
}

// Telemetry: the extractor's YAML output is the only source of numbers.
function telemetryFor(id) {
  let stdout;
  try {
    stdout = execFileSync('npm', ['run', 'metrics:extract', '--', id], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 16 * 1024 * 1024,
    });
  } catch (error) {
    fail(
      `npm run metrics:extract -- ${id} failed: ${String(error.stderr ?? error.message).trim()}`,
    );
  }
  // npm prints `>` header lines around the script's indented YAML fields.
  const yamlText = stdout
    .split('\n')
    .filter((line) => /^\s{4}[a-z_]+\s*:/.test(line))
    .join('\n');
  let data;
  try {
    data = parse(yamlText);
  } catch (error) {
    fail(`cannot parse metrics:extract YAML: ${error.message}`);
  }
  if (!data || typeof data !== 'object') fail('metrics:extract produced no YAML telemetry.');
  for (const key of [...TELEMETRY_NUMBERS, ...CYCLE_FIELDS]) {
    if (data[key] !== undefined && (typeof data[key] !== 'number' || !Number.isFinite(data[key]))) {
      fail(`telemetry \`${key}\` is not a finite number: ${data[key]}`);
    }
  }
  for (const key of ['agent_model', 'session_id']) {
    if (typeof data[key] !== 'string' || !data[key].trim())
      fail(`telemetry \`${key}\` is missing.`);
  }
  for (const key of TELEMETRY_NUMBERS) {
    if (data[key] === undefined) fail(`telemetry \`${key}\` is missing — no invented numbers.`);
  }
  return data;
}
const telemetry = telemetryFor(sessionID);

// Executor STOP / adjudication: examine the LAST assistant text of the export.
function detectStop(id) {
  let exported;
  try {
    exported = execFileSync('opencode', ['session', 'export', id], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 128 * 1024 * 1024,
    });
  } catch (error) {
    fail(`opencode session export ${id} failed: ${String(error.stderr ?? error.message).trim()}`);
  }
  let data;
  try {
    data = JSON.parse(exported);
  } catch (error) {
    fail(`cannot parse opencode session export ${id}: ${error.message}`);
  }
  const messages = Array.isArray(data?.messages) ? data.messages : [];
  let lastText = '';
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (message?.type !== 'assistant') continue;
    const parts = Array.isArray(message.content) ? message.content : [];
    const text = [
      typeof message.text === 'string' ? message.text : '',
      ...parts.filter((p) => p?.type === 'text' && typeof p.text === 'string').map((p) => p.text),
    ]
      .join('\n')
      .trim();
    if (text) {
      lastText = text;
      break;
    }
  }
  // A genuine stop is DECLARED at the head of the final report (R3d's
  // "**DL-6 stop — no implementation, no commit.**"). Probe/adjudication
  // sections further down carry the same words without being a stop.
  const head = lastText.slice(0, 800);
  if (/\bSTOP\b|unsatisfiable|DL-6|adjudicat/i.test(head)) {
    if (!allowStop || typeof meta.human_gate !== 'string' || !meta.human_gate.trim()) {
      fail(
        'executor STOP/adjudication declared at the head of the LAST assistant text — routes to human gate (re-run with --allow-stop and meta.human_gate).',
      );
    }
    console.error(`close-slice: --allow-stop honoured; human_gate: ${meta.human_gate}`);
  }
}
detectStop(sessionID);

// Planned ledger entry: one YAML block appended (never a reserialization of
// the whole ledger, which carries human-written comments and folded notes).
function entryYaml() {
  const lines = [`  - id: ${scalar(entryId)}`];
  if (Array.isArray(meta.slice)) {
    lines.push('    slice:');
    for (const slice of meta.slice) lines.push(`      - ${scalar(slice)}`);
  } else {
    lines.push(`    slice: ${scalar(meta.slice)}`);
  }
  lines.push('    name: >-', folded(meta.name));
  lines.push(`    brief: ${scalar(brief)}`);
  lines.push(`    agent: ${scalar(meta.agent)}`);
  if (meta.lead_model !== undefined && meta.lead_model.trim()) {
    lines.push(`    lead_model: ${scalar(meta.lead_model)}`);
  }
  lines.push(`    agent_model: ${scalar(telemetry.agent_model)}`);
  lines.push(`    session_id: ${scalar(telemetry.session_id)}`);
  for (const key of ['tokens_input', 'tokens_output', 'tokens_reasoning', 'tokens_cache_read']) {
    lines.push(`    ${key}: ${telemetry[key]}`);
  }
  lines.push(`    cost_usd: ${telemetry.cost_usd}`);
  for (const key of ['human_interventions', 'agent_review_rounds'])
    lines.push(`    ${key}: ${meta[key]}`);
  lines.push(`    guardrail_failures: ${telemetry.guardrail_failures}`);
  for (const key of ['fix_commits', 'defects_escaped']) lines.push(`    ${key}: ${meta[key]}`);
  // Optional advisory cycle-time diagnostics, from the extractor only.
  for (const key of CYCLE_FIELDS) {
    if (telemetry[key] !== undefined) lines.push(`    ${key}: ${telemetry[key]}`);
  }
  lines.push('    notes: >-', folded(meta.notes));
  return `${lines.join('\n')}\n`;
}
const entry = entryYaml();

// PR-body stub: five decision sections with a collapsed record; the Review
// path's backticked pointers are checked against the repo by the named
// check-pr-notes.mjs shape check.
function prStub() {
  const record = [
    `<details><summary>Record — <b>${scalar(entryId)}</b> telemetry & close-out artifacts</summary>`,
    '',
    `- Entry id: \`${entryId}\`; brief: \`${brief}\`; ledger: \`${LEDGER}\`.`,
    `- Session: \`${telemetry.session_id}\`; agent model: \`${telemetry.agent_model}\`.`,
    `- Tokens (input/output/reasoning/cache read): ${telemetry.tokens_input}/${telemetry.tokens_output}/${telemetry.tokens_reasoning}/${telemetry.tokens_cache_read}; cost_usd: ${telemetry.cost_usd}.`,
    `- Extracted guardrail_failures: ${telemetry.guardrail_failures}; human_interventions: ${meta.human_interventions}; agent_review_rounds: ${meta.agent_review_rounds}; fix_commits: ${meta.fix_commits}; defects_escaped: ${meta.defects_escaped}.`,
    ...CYCLE_FIELDS.filter((k) => telemetry[k] !== undefined).map(
      (k) => `- Advisory ${k}: ${telemetry[k]}.`,
    ),
    `- Meta notes: ${meta.notes}`,
    `- PR-body stub: \`/tmp/opencode/pr-body-${entryId}.md\`; validated by \`scripts/check-pr-notes.mjs\` with env PR_BODY.`,
    '',
    '</details>',
  ].join('\n');
  return `### TL;DR

Mechanical Step 3 close-out: one ledger entry, the brief's final tick, the docs-only gate, and a validated PR-body stub. Telemetry is extracted from the executor session export; no counts are estimated.

### Review path

1. \`scripts/preflight-brief.mjs\` — lead-side read-only brief preflight; what PASS/FAIL means (if you read only one file).
2. \`scripts/close-slice.mjs\` — the close-out command: telemetry, STOP detection, ledger append, tick, docs-only gate, commit, stub validation.
3. \`AGENTS.md\` — the 3-step lifecycle and the named gates.
4. \`FACTORY.md\` — this app's instantiation of the kit contract.
5. \`package.json\` — the \`preflight\`, \`close-slice\` and \`verify:docs\` scripts.

### Decisions needed

- Process-contract change: \`npm run preflight -- <brief>\` PASS is required in the brief's Step 1 line before dispatch; Step 3 uses \`npm run close-slice\`.
- \`.github/cockpit-paths.yml\` names \`scripts/preflight-brief.mjs\` and \`scripts/close-slice.mjs\` under protected — confirm the cockpit scope.
- Kit PR and app PR cite each other (cross-repo capture rule); neither counts done until both land.

### Risk map

- Gate scope: \`verify:docs\` is an ADDITIONAL docs-only gate (format:check + lint + unit + guard, no e2e); full \`npm run verify\` stays the code/CI gate.
- Ledger/tick pairing: a recorded entry whose brief still shows unticked steps is a red \`guard-metrics\` (DL-7); entry and tick land in one commit.
- STOP handling: an executor STOP in the last assistant text routes to the human gate unless \`--allow-stop\` with meta \`human_gate\` is given.

### Verification

- \`npm run verify:docs\` green for this docs-only close-out (the pre-commit chain).
- CI \`build\` still runs full \`npm run verify\` (format:check → lint → unit → guard → e2e).

${record}
`;
}
const stub = prStub();
const stubPath = join(PR_BODY_DIR, `pr-body-${entryId}.md`);
mkdirSync(PR_BODY_DIR, { recursive: true });
writeFileSync(stubPath, stub, 'utf8');
try {
  execFileSync(process.execPath, [join(ROOT, 'scripts', 'check-pr-notes.mjs')], {
    cwd: ROOT,
    env: { ...process.env, PR_BODY: stub },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
} catch (error) {
  fail(
    `PR-body stub \`${stubPath}\` fails scripts/check-pr-notes.mjs: ${String(error.stderr ?? error.stdout ?? error.message).trim()}`,
  );
}
console.log(`close-slice: PR-body stub ${stubPath} valid (scripts/check-pr-notes.mjs)`);

if (dryRun) {
  console.log(
    'close-slice: DRY RUN — validation, telemetry, STOP detection and PR stub done; zero repo mutations.',
  );
  console.log('close-slice: planned ledger entry:');
  process.stdout.write(entry);
  process.exit(0);
}

appendFileSync(LEDGER, `${ledgerText.endsWith('\n') ? '' : '\n'}${entry}`, 'utf8');
const ticked = briefText.replace(/^(\s*)- \[ \] Step 3\b/m, '$1- [x] Step 3');
if (ticked === briefText) fail(`could not tick Step 3 in \`${brief}\`.`);
writeFileSync(brief, ticked, 'utf8');

try {
  execFileSync('npm', ['run', 'verify:docs'], { cwd: ROOT, stdio: 'inherit' });
} catch (error) {
  fail(
    `npm run verify:docs rejected the close-out (${error.status ?? 'unknown'}) — fix the named cause.`,
  );
}
execFileSync('git', ['add', '--', LEDGER, brief], { cwd: ROOT });
try {
  execFileSync(
    'git',
    [
      'commit',
      '-m',
      `docs(metrics): ${entryId} Step 3 — close-slice telemetry, brief ticked (step 3)`,
    ],
    { cwd: ROOT, stdio: 'inherit' },
  );
} catch (error) {
  fail(`git commit rejected the close-out (${error.status ?? 'unknown'}) — fix the named cause.`);
}
console.log(
  `close-slice: OK (${entryId} — ledger entry, Step 3 tick, verify:docs, commit, PR stub)`,
);
