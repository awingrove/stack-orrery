// cockpit-lib — the shared machinery behind scripts/cockpit.mjs: the git
// helper, the settings reader, the glob matcher, diff parsing, the gate
// reader, the rejections backstop reader, test-churn counting, and the
// ledger reader with its supervision logic. Reads only the values the entry
// passes in, git, and the GitHub API; posts nothing itself. A die() here is
// an instrument error reported for the human, not a verdict.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const MAX_INPUT_BYTES = 64 * 1024;
const GIT_OPTS = { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 };

const tryGit = (args, opts = GIT_OPTS) => {
  try {
    return execFileSync('git', args, opts);
  } catch {
    return null;
  }
};

export function die(message) {
  console.error(`cockpit: ${message}`);
  process.exit(2);
}

// Glob matcher for the settings file's only metacharacters: `*` (no slash)
// and `**` (any depth). Copied from guard-slices.mjs house style.
export function globToRegExp(glob) {
  const escaped = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  const body = escaped.replace(/\*\*/g, ' ').replace(/\*/g, '[^/]*').replace(/ /g, '.*');
  return new RegExp(`^${body}$`);
}

export function git(args, what) {
  const out = tryGit(args);
  if (out === null) die(`could not read ${what} (git ${args[0]} failed).`);
  return out;
}

// Minimal reader for the settings file's fixed shape (top-level `key:` plus
// `- item` lists and plain scalar keys). Not a YAML parser: a value with a
// custom tag, alias or anchor makes the input unreadable (reported, not
// guessed).
export function readSettings(settingsPath) {
  let raw;
  try {
    raw = readFileSync(settingsPath, 'utf8');
  } catch {
    die(`could not read ${settingsPath} from the base checkout.`);
  }
  if (Buffer.byteLength(raw, 'utf8') > MAX_INPUT_BYTES) {
    die(`could not read ${settingsPath} (over ${MAX_INPUT_BYTES} bytes).`);
  }
  const settings = { protected: [], test_paths: [], human_login: '', ledger: '' };
  let current = null;
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) continue;
    if (/^[A-Za-z_][A-Za-z0-9_]*:$/.test(trimmed)) {
      const key = trimmed.slice(0, -1);
      if (!(key in settings)) die(`could not read ${settingsPath} (unknown key \`${key}\`).`);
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
    die(`could not read ${settingsPath} (unexpected line: ${trimmed.slice(0, 40)}).`);
  }
  return settings;
}

// NUL-delimited, rename detection off: a moved protected file is a deletion
// plus an addition, and untrusted file names cannot inject record separators.
export function readChangedPaths(mergeBase, headSha) {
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
  return changed;
}

// NAMED when the path text appears verbatim between the "Decisions needed"
// heading and the next heading; a body without it leaves every path UNNAMED.
export function decisionsSection(body) {
  const heading = /^#{1,6}[ \t]+Decisions needed\b.*$/m.exec(body);
  if (!heading) return null;
  const rest = body.slice(heading.index + heading[0].length);
  const next = /^#{1,6}[ \t]/m.exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

// --- check runs: the gate reader and the rejections backstop ----------------
async function checkRunsOf(repository, sha, token) {
  let response;
  try {
    response = await fetch(
      `https://api.github.com/repos/${repository}/commits/${sha}/check-runs?per_page=100`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          'User-Agent': 'cockpit-instrument',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      },
    );
  } catch {
    return { ok: false, detail: 'API unreachable' };
  }
  if (!response.ok) return { ok: false, detail: `API status ${response.status}` };
  const data = await response.json();
  return { ok: true, runs: data.check_runs ?? [] };
}

// Keeps, per check name, only the run with the most recent start time (ties
// broken by the higher id): a name with an older in-progress run beside a
// newer completed one reports the newer run's conclusion, once per name; Map
// insertion order preserves each name's first appearance in the API list.
function latestRunByName(runs) {
  const byName = new Map();
  for (const run of runs) {
    const kept = byName.get(run.name);
    const started = run.started_at ?? '';
    const keptStarted = kept?.started_at ?? '';
    if (!kept || started > keptStarted || (started === keptStarted && run.id > kept.id)) {
      byName.set(run.name, run);
    }
  }
  return byName;
}

export async function readGate({ repository, sha, token }) {
  if (!token) return 'not checked (no token)';
  const read = await checkRunsOf(repository, sha, token);
  if (!read.ok) return `not checked (${read.detail})`;
  const kept = latestRunByName(read.runs);
  if (kept.size === 0) return 'no check runs recorded for this commit';
  return [...kept.values()]
    .map((r) =>
      r.status === 'completed' ? `${r.name}: ${r.conclusion}` : `${r.name}: in progress`,
    )
    .join(', ');
}

// Reads with a small concurrency limit: a 20-commit PR costs a few round trips.
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next;
      next += 1;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// The Rejections backstop: gate rejections that reached CI, read per commit
// between the merge base and the head, oldest first. Local verify runs and
// declined pushes are invisible to it — they stay with the session extractor.
// An unreadable read makes the whole line "not checked (…)", not a partial count.
const unchecked = (note) => ({ checked: false, note, count: null, streak: null, failing: [] });

export async function readRejections({ repository, mergeBase, headSha, token }) {
  if (!token) return unchecked('no token');
  const raw = tryGit(['rev-list', '--reverse', `${mergeBase}..${headSha}`]);
  if (raw === null) return unchecked('git rev-list failed');
  const commits = raw.split('\n').filter(Boolean);
  const results = await mapLimit(commits, 3, async (sha) => {
    const read = await checkRunsOf(repository, sha, token);
    if (!read.ok) return read;
    const build = latestRunByName(read.runs).get('build');
    return { ok: true, failed: build?.status === 'completed' && build.conclusion === 'failure' };
  });
  const unread = results.find((r) => !r.ok);
  if (unread) return unchecked(unread.detail);
  const failing = commits.filter((_, i) => results[i].failed);
  let streak = 0;
  let current = 0;
  for (const r of results) {
    current = r.failed ? current + 1 : 0;
    streak = Math.max(streak, current);
  }
  return {
    checked: true,
    note: null,
    count: failing.length,
    streak,
    failing: failing.map((sha) => sha.slice(0, 7)),
  };
}

const ASSERTION = /\b(?:expect|assert)\b/;
const SKIP_FOCUS = /[.(](?:skip|only)\s*\(|\bxit\s*\(|\bxdescribe\s*\(/;
const TITLE = /\b(?:it|test|describe)\s*\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g;

const titlesIn = (line) => [...line.matchAll(TITLE)].map((m) => m[2]);

export function testChurn(mergeBase, headSha, testChanges) {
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

  return {
    files: {
      added: byStatus('A'),
      modified: byStatus('M'),
      deleted: byStatus('D'),
    },
    assertions: { removed: assertionsRemoved, added: assertionsAdded },
    skip_focus_lines_added: skipFocusAdded,
    titles_removed: titlesRemovedOnly,
  };
}

// --- supervision: ledger entries this pull request adds or edits ------------
// The ledger travels as data: read with git show, parsed in memory, written
// nowhere inside the repo. An entry starts at a two-space dash `id:` line and
// carries four-space `id` / `agent` / `lead_model` / `agent_model` scalars;
// folded scalars ride by as continuations; an unclassifiable line makes the
// ledger unreadable — reported, not a value.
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
  return tryGit(['show', `${sha}:${path}`], { ...GIT_OPTS, maxBuffer: 4 * 1024 * 1024 });
}

// undefined = the ledger is absent at that sha; null = present but unreadable.
const readLedger = (sha, ledgerPath) => {
  const raw = gitShow(sha, ledgerPath);
  return raw === null ? undefined : parseLedger(raw);
};

export function readSupervision({ ledgerPath, headSha, mergeBase, decisions }) {
  const supervision = { note: 'no ledger entries in this pull request', entries: [] };
  if (ledgerPath === '') {
    supervision.note = 'no ledger path configured in the settings file';
    return supervision;
  }
  const head = readLedger(headSha, ledgerPath);
  const base = head ? readLedger(mergeBase, ledgerPath) : null;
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
        if (e.agent === 'reserved' && !(decisions !== null && RESERVED.test(decisions))) {
          const briefRaw = e.brief === undefined ? null : gitShow(headSha, e.brief);
          const readable = briefRaw !== null;
          if (!readable) briefNote = 'brief not readable';
          if (!readable || !RESERVED.test(briefRaw)) {
            flags.push('reserved tier without a recorded human decision');
          }
        }
        return { ...e, agent: e.agent ?? 'unknown', flags, brief_note: briefNote };
      });
  }
  return supervision;
}
