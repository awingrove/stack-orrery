// cockpit — factory cockpit instruments, mechanically computed (factory-cockpit
// plan, calibration step). Reads only environment variables and git; posts
// nothing itself. The workflow (.github/workflows/cockpit.yml) runs this from
// the pull request's base checkout, so ./.github/cockpit-paths.yml is the
// base-branch list by construction; pull-request-controlled values arrive as
// environment variables and are treated as untrusted data. A block written to
// --out-dir is the only side effect; the interpretation is the human's.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SETTINGS = '.github/cockpit-paths.yml';
const MAX_INPUT_BYTES = 64 * 1024;
const MAX_LISTED_PATHS = 20;
const GIT_OPTS = { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 };

function die(message) {
  console.error(`cockpit: ${message}`);
  process.exit(2);
}

const env = process.env;
const prNumber = env.PR_NUMBER;
const baseSha = env.PR_BASE_SHA;
const headSha = env.PR_HEAD_SHA;
const prBody = env.PR_BODY ?? '';
const repository = env.GITHUB_REPOSITORY;
const outDirArg = process.argv.indexOf('--out-dir');
const outDir = outDirArg !== -1 ? process.argv[outDirArg + 1] : undefined;

if (!prNumber || !baseSha || !headSha || !repository || !outDir) {
  die(
    'missing required input (PR_NUMBER, PR_BASE_SHA, PR_HEAD_SHA, GITHUB_REPOSITORY, --out-dir).',
  );
}

// Glob matcher for the settings file's only metacharacters: `*` (no slash)
// and `**` (any depth). Copied from guard-slices.mjs house style.
function globToRegExp(glob) {
  const escaped = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  const body = escaped.replace(/\*\*/g, ' ').replace(/\*/g, '[^/]*').replace(/ /g, '.*');
  return new RegExp(`^${body}$`);
}

function git(args, what) {
  try {
    return execFileSync('git', args, GIT_OPTS);
  } catch {
    die(`could not read ${what} (git ${args[0]} failed).`);
  }
}

// Minimal reader for the settings file's fixed shape (top-level `key:` plus
// `- item` lists and plain scalar keys). Not a YAML parser: a value with a
// custom tag, alias or anchor makes the input unreadable (reported, not
// guessed).
function readSettings() {
  let raw;
  try {
    raw = readFileSync(SETTINGS, 'utf8');
  } catch {
    die(`could not read ${SETTINGS} from the base checkout.`);
  }
  if (Buffer.byteLength(raw, 'utf8') > MAX_INPUT_BYTES) {
    die(`could not read ${SETTINGS} (over ${MAX_INPUT_BYTES} bytes).`);
  }
  const settings = { protected: [], test_paths: [], human_login: '', ledger: '' };
  let current = null;
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) continue;
    if (/^[A-Za-z_][A-Za-z0-9_]*:$/.test(trimmed)) {
      const key = trimmed.slice(0, -1);
      if (!(key in settings)) die(`could not read ${SETTINGS} (unknown key \`${key}\`).`);
      current = Array.isArray(settings[key]) ? key : null;
      continue;
    }
    if (/^(?:human_login|ledger):\s*\S+$/.test(trimmed)) {
      const colon = trimmed.indexOf(':');
      settings[trimmed.slice(0, colon)] = trimmed.slice(colon + 1).trim();
      current = null;
      continue;
    }
    if (current && /^- \S.*$/.test(trimmed)) {
      settings[current].push(trimmed.slice(2).trim());
      continue;
    }
    die(`could not read ${SETTINGS} (unexpected line: ${trimmed.slice(0, 40)}).`);
  }
  return settings;
}

const settings = readSettings();
const protectedRes = settings.protected.map((g) => globToRegExp(g));
const testPathRes = settings.test_paths.map((g) => globToRegExp(g));

const mergeBase = git(['merge-base', baseSha, headSha], 'the merge base').trim();

// NUL-delimited, rename detection off: a moved protected file is a deletion
// plus an addition, and untrusted file names cannot inject record separators.
const diffRaw = git(
  ['diff', '--name-status', '--no-renames', '-z', mergeBase, headSha],
  'the pull-request diff',
);
const fields = diffRaw.split('\0');
const changed = [];
for (let i = 0; i < fields.length - 1; i += 1) {
  const status = fields[i];
  const path = fields[i + 1];
  if (!status || !path) continue;
  changed.push({ status, path });
  if (/^[RC]/.test(status)) i += 1; // copies/renames carry a second path
}

// --- protected paths -------------------------------------------------------
// NAMED when the path text appears verbatim between the "Decisions needed"
// heading and the next heading; a body without that heading leaves every
// protected path UNNAMED.
function decisionsSection(body) {
  const heading = /^#{1,6}[ \t]+Decisions needed\b.*$/m.exec(body);
  if (!heading) return null;
  const rest = body.slice(heading.index + heading[0].length);
  const next = /^#{1,6}[ \t]/m.exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

const decisions = decisionsSection(prBody);
const protectedPaths = changed
  .filter(({ path }) => protectedRes.some((re) => re.test(path)))
  .map(({ path }) => ({
    path,
    named: decisions !== null && decisions.includes(path),
  }));

// --- test churn ------------------------------------------------------------
const testChanges = changed.filter(({ path }) => testPathRes.some((re) => re.test(path)));

const ASSERTION = /\b(?:expect|assert)\b/;
const SKIP_FOCUS = /[.(](?:skip|only)\s*\(|\bxit\s*\(|\bxdescribe\s*\(/;
const TITLE = /\b(?:it|test|describe)\s*\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g;

function titlesIn(line) {
  const found = [];
  for (const m of line.matchAll(TITLE)) found.push(m[2]);
  return found;
}

let assertionsRemoved = 0;
let assertionsAdded = 0;
let skipFocusAdded = 0;
const titlesAdded = new Set();
const titlesRemoved = new Set();

if (testChanges.length > 0) {
  const lineDiff = git(
    ['diff', '--no-renames', '-U0', mergeBase, headSha, '--', ...testChanges.map((c) => c.path)],
    'the test-file line diff',
  );
  for (const line of lineDiff.split('\n')) {
    if (/^---( |$)/.test(line) || /^\+\+\+( |$)/.test(line) || line.startsWith('@@')) continue;
    if (line.startsWith('-')) {
      const body = line.slice(1);
      if (ASSERTION.test(body)) assertionsRemoved += 1;
      for (const t of titlesIn(body)) titlesRemoved.add(t);
    } else if (line.startsWith('+')) {
      const body = line.slice(1);
      if (ASSERTION.test(body)) assertionsAdded += 1;
      if (SKIP_FOCUS.test(body)) skipFocusAdded += 1;
      for (const t of titlesIn(body)) titlesAdded.add(t);
    }
  }
}
const titlesRemovedOnly = [...titlesRemoved].filter((t) => !titlesAdded.has(t));
const byStatus = (s) => testChanges.filter((c) => c.status === s).map((c) => c.path);

const testChurn = {
  files: {
    added: byStatus('A'),
    modified: byStatus('M'),
    deleted: byStatus('D'),
  },
  assertions: { removed: assertionsRemoved, added: assertionsAdded },
  skip_focus_lines_added: skipFocusAdded,
  titles_removed: titlesRemovedOnly,
};

// --- gate: check runs on the head commit -----------------------------------
async function readGate() {
  if (!env.GITHUB_TOKEN) return 'not checked (no token)';
  let response;
  try {
    response = await fetch(
      `https://api.github.com/repos/${repository}/commits/${headSha}/check-runs?per_page=100`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${env.GITHUB_TOKEN}`,
          'User-Agent': 'cockpit-instrument',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      },
    );
  } catch {
    return 'not checked (API unreachable)';
  }
  if (!response.ok) return `not checked (API status ${response.status})`;
  const data = await response.json();
  const runs = (data.check_runs ?? []).map((r) => ({
    name: r.name,
    status: r.status,
    conclusion: r.conclusion,
  }));
  const line = runs
    .map((r) =>
      r.status === 'completed' ? `${r.name}: ${r.conclusion}` : `${r.name}: in progress`,
    )
    .join(', ');
  return runs.length > 0 ? line : 'no check runs recorded for this commit';
}

const gateLine = await readGate();

// --- output ----------------------------------------------------------------
// Backticks escaped: a path containing a backtick is wrapped in a longer
// CommonMark code span (padded), so it renders inside the span verbatim.
const codeSpan = (p) => (p.includes('`') ? `\`\` ${p} \`\`` : `\`${p}\``);
const listOr = (items, render) => {
  const shown = items.slice(0, MAX_LISTED_PATHS).map(render);
  if (items.length > MAX_LISTED_PATHS) {
    shown.push(`… (${items.length - MAX_LISTED_PATHS} more)`);
  }
  return shown;
};

// --- supervision: ledger entries this pull request adds or edits ------------
// The ledger travels as data: read with git show, parsed in memory, written
// nowhere inside the repo. An entry starts at a two-space dash `id:` line and
// carries four-space `id` / `agent` / `lead_model` / `agent_model` scalars;
// folded scalars ride by as continuations; an unclassifiable line makes the
// whole ledger unreadable — reported, not a value.
const KEYS = new Set(['id', 'agent', 'lead_model', 'agent_model', 'brief']);
const DIFF_KEYS = ['agent', 'lead_model', 'agent_model'];
const FIELD = /^ {4}([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/;
const BLOCK = /^[>|][+-]?$/;
const RESERVED = /\breserved\b/i;
function parseLedger(text) {
  const entries = [];
  let inEntries = false;
  let current = null;
  for (const line of text.split('\n')) {
    const t = line.trim();
    if (t === '' || t.startsWith('#')) continue;
    if (!inEntries) {
      if (t !== 'entries:') return null;
      inEntries = true;
    } else if (/^ {5,}/.test(line) && current) {
      // a folded scalar or nested list riding under the current entry
    } else {
      const started = /^ {2}- id:\s*(\S.*)$/.exec(line);
      if (started) {
        const id = started[1].trim();
        if (BLOCK.test(id)) return null;
        current = { id };
        entries.push(current);
      } else {
        const field = FIELD.exec(line);
        if (!field) return null;
        const value = field[2].trim();
        if (current && KEYS.has(field[1]) && value && !BLOCK.test(value)) {
          current[field[1]] = value;
        }
      }
    }
  }
  return entries;
}
function gitShow(sha, path) {
  // 4 MB read cap: an oversized ledger or brief reads as unreadable, not as data.
  const capped = { ...GIT_OPTS, maxBuffer: 4 * 1024 * 1024 };
  try {
    return execFileSync('git', ['show', `${sha}:${path}`], capped);
  } catch {
    return null;
  }
}
// undefined = the ledger is absent at that sha; null = present but unreadable.
const readLedger = (sha) => {
  const raw = gitShow(sha, settings.ledger);
  if (raw === null) return undefined;
  return parseLedger(raw);
};
const supervision = { note: 'no ledger entries in this pull request', entries: [] };
if (settings.ledger === '') {
  supervision.note = 'no ledger path configured in the settings file';
} else {
  const head = readLedger(headSha);
  const base = head ? readLedger(mergeBase) : null;
  if (!head || base === null) {
    supervision.note = 'could not read ledger';
  } else {
    const baseById = new Map((base ?? []).map((e) => [e.id, e]));
    supervision.entries = head
      .filter((e) => {
        const before = baseById.get(e.id);
        return !before || DIFF_KEYS.some((k) => before[k] !== e[k]);
      })
      .map((e) => {
        const flags = [];
        let briefNote = null;
        if (e.lead_model !== undefined && e.lead_model === e.agent_model) {
          flags.push('lead and executor on the same model');
        }
        if (e.agent === 'reserved') {
          if (!(decisions !== null && RESERVED.test(decisions))) {
            const briefRaw = e.brief === undefined ? null : gitShow(headSha, e.brief);
            const readable = briefRaw !== null;
            if (!readable) briefNote = 'brief not readable';
            if (!readable || !RESERVED.test(briefRaw)) {
              flags.push('reserved tier without a recorded human decision');
            }
          }
        }
        return {
          ...e,
          agent: e.agent ?? 'unknown',
          flags,
          brief_note: briefNote,
        };
      });
  }
}
// One line per changed entry: id, tier (or pre-tier class), up to two flags.
const rowLine = (row) =>
  [
    `  - ${codeSpan(row.id)} — ${codeSpan(row.agent)} — `,
    row.flags.length > 0 ? row.flags.join('; ') : 'no flags',
    row.brief_note === null ? '' : ` (${row.brief_note})`,
  ].join('');
const ledgerNote = () =>
  supervision.entries.length === 0
    ? supervision.note
    : `ledger entries in this pull request: ${supervision.entries.length}`;
const supervisionMd = [`- **Ledger:** ${ledgerNote()}`, ...listOr(supervision.entries, rowLine)];

const gateMd = `- **Gate:** ${gateLine}`;
const protectedMd =
  protectedPaths.length === 0
    ? ['- **Protected paths:** none touched']
    : [
        `- **Protected paths:** ${protectedPaths.length} touched`,
        ...listOr(
          protectedPaths,
          (p) =>
            `  - ${codeSpan(p.path)} — ${p.named ? 'NAMED' : 'UNNAMED'}${
              p.named ? '' : ' (not named under "Decisions needed")'
            }`,
        ),
      ];
const churn = testChurn;
const churnMd = [
  `- **Test churn:** files added ${churn.files.added.length}, modified ${churn.files.modified.length}, deleted ${churn.files.deleted.length}; assertion lines removed ${churn.assertions.removed}, added ${churn.assertions.added}; skip-or-focus lines added ${churn.skip_focus_lines_added}; titles removed ${churn.titles_removed.length}`,
  ...listOr(churn.files.added, (p) => `  - added: ${codeSpan(p)}`),
  ...listOr(churn.files.modified, (p) => `  - modified: ${codeSpan(p)}`),
  ...listOr(churn.files.deleted, (p) => `  - deleted: ${codeSpan(p)}`),
  ...listOr(churn.titles_removed, (t) => `  - title removed: ${codeSpan(t)}`),
];

const block = [
  '<!-- factory-cockpit -->',
  `### Factory cockpit — mechanical instruments (PR #${prNumber})`,
  '',
  'Calibration run: no verdict line; every value below is computed, not authored.',
  '',
  gateMd,
  ...protectedMd,
  ...churnMd,
  ...supervisionMd,
  '',
].join('\n');

const json = {
  pr_number: Number(prNumber) || prNumber,
  base_sha: baseSha,
  head_sha: headSha,
  merge_base: mergeBase,
  gate: gateLine,
  protected_paths: protectedPaths,
  test_churn: testChurn,
  supervision: { note: ledgerNote(), entries: supervision.entries },
};

try {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'block.md'), block);
  writeFileSync(join(outDir, 'instruments.json'), `${JSON.stringify(json, null, 2)}\n`);
} catch {
  die(`could not write the instruments block to ${outDir}.`);
}
console.log(`cockpit: block.md + instruments.json written to ${outDir}`);
