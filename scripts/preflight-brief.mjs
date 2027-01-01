// preflight-brief — the lead-side brief preflight (kit PLAN-FORMAT.md's
// "Brief preflight" clause, DESIGN-REVIEW.md item 7). Read-only: resolve
// backticked step paths, `file::title` refs, NAMED NEGATIVE observation
// surfaces, and the Step 1 line's preflight record. A FAIL blocks dispatch
// (amend the brief and re-sign); this is not a named gate.
//
// Usage: node scripts/preflight-brief.mjs <brief>
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const PATH_TOKEN = /`([^`]+)`/g;
// Path-like: copied from scripts/guard-plan-ticks.mjs (tick-honesty rule).
const looksLikePath = (t) =>
  !t.includes(' ') &&
  !t.startsWith('http') &&
  (t.startsWith('.') || t.endsWith('/') || /\.[A-Za-z0-9]{1,8}$/.test(t));

const FROZEN_MARK = /NO change|untouched|frozen|stays/;
const TITLE_CALL = /\b(?:it|test)\s*\(\s*(['"`])(.*?)\1/g;

function stripFences(text) {
  let inFence = false;
  return text
    .split('\n')
    .filter((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        inFence = !inFence;
        return false;
      }
      return !inFence;
    })
    .join('\n');
}

function testFiles() {
  const out = [];
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|mjs)$/.test(entry.name)) out.push(relative('.', full).split(sep).join('/'));
    }
  };
  walk('test');
  walk('e2e');
  return out;
}

const TEST_FILES = testFiles();
const TITLES = new Map(
  TEST_FILES.map((file) => [
    file,
    [...readFileSync(file, 'utf8').matchAll(TITLE_CALL)].map((m) => m[2]),
  ]),
);

// A `file::title` ref names a test/e2e file (or an e2e spec stem) and an
// `it(`/`test(` title string in it; a title fragment resolves as well, per
// the kit's manifest test-ref grammar. Bare word pairs such as the format
// mention `file::title` are not refs.
function refResolves(head, title) {
  const isPath = head.includes('/') || /\.(js|mjs)$/.test(head);
  const candidates = isPath
    ? [head]
    : TEST_FILES.filter((file) => {
        const stem = file
          .replace(/^.*\//, '')
          .replace(/\.(js|mjs)$/, '')
          .replace(/\.spec$/, '');
        return stem === head;
      });
  if (isPath && !TITLES.has(head)) return false;
  if (candidates.length === 0) return null; // format mention, not a ref
  return candidates.some((file) =>
    (TITLES.get(file) ?? []).some((t) => t === title || t.includes(title)),
  );
}

function backtickedTokens(text) {
  return [...text.matchAll(PATH_TOKEN)].map((m) => m[1]);
}

function frozenPin(path, fullText) {
  for (const m of fullText.matchAll(new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'))) {
    // Brief text within 200 chars of that path (plus a short lead-in for
    // "NO change to `path`"): a frozen pin is not a permitted surface.
    const start = Math.max(0, m.index - 32);
    const end = Math.min(fullText.length, m.index + path.length + 200);
    if (FROZEN_MARK.test(fullText.slice(start, end))) return true;
  }
  return false;
}

const args = process.argv.slice(2);
if (args.length !== 1 || args[0].startsWith('-')) {
  console.error('preflight: Usage: node scripts/preflight-brief.mjs <brief>');
  process.exit(1);
}
const brief = args[0];
if (!existsSync(brief)) {
  console.error(`preflight: brief \`${brief}\` does not exist.`);
  process.exit(1);
}

const lines = stripFences(readFileSync(brief, 'utf8')).split('\n');
const fullText = lines.join('\n');
// Masked lines keep the offsets so a backticked mention of the marker is
// never mistaken for a `NAMED NEGATIVE:` clause.
const masked = lines.map((line) => line.replace(PATH_TOKEN, (m) => ' '.repeat(m.length)));
const failures = [];
const fail = (msg) => failures.push(`preflight: ${msg}`);

let stepPaths = 0;
function stepText(i, first) {
  let text = first;
  for (
    let j = i + 1;
    j < lines.length && /^\s{2,}\S/.test(lines[j]) && !/^\s*- \[/.test(lines[j]);
    j++
  ) {
    text += ` ${lines[j].trim()}`;
  }
  return text;
}

for (const [i, line] of lines.entries()) {
  const m = line.match(/^\s*- \[[ x]\] (.*)/);
  if (!m) continue;
  for (const token of backtickedTokens(stepText(i, m[1]))) {
    if (!looksLikePath(token)) continue;
    const cleaned = token.replace(/[:（(].*$/, '');
    stepPaths++;
    if (!existsSync(cleaned)) {
      fail(`${brief}:${i + 1} — step names \`${token}\` but \`${cleaned}\` does not exist.`);
    }
  }
}

// `file::title` refs are checked across the brief, not just in step lines.
for (const [i, line] of lines.entries()) {
  for (const token of backtickedTokens(line)) {
    if (!token.includes('::')) continue;
    const [head, ...rest] = token.split('::');
    const title = rest.join('::');
    const resolved = refResolves(head, title);
    if (resolved === false) {
      fail(
        `${brief}:${i + 1} — \`${token}\` does not resolve to an \`it(\`/\`test(\` title in test/** or e2e/**.`,
      );
    }
  }
}

let namedNegatives = 0;
for (const [i, mask] of masked.entries()) {
  if (!/NAMED NEGATIVE:/.test(mask)) continue;
  namedNegatives++;
  const clause = lines.slice(i, i + 4).join(' ');
  let permitted = false;
  for (const token of backtickedTokens(clause)) {
    if (token.includes('::')) {
      const [head, ...rest] = token.split('::');
      if (refResolves(head, rest.join('::')) === true) permitted = true;
    } else if (looksLikePath(token)) {
      const cleaned = token.replace(/[:（(].*$/, '');
      if (existsSync(cleaned) && !frozenPin(cleaned, fullText)) permitted = true;
    }
  }
  if (!permitted) {
    fail(
      `${brief}:${i + 1} — NAMED NEGATIVE clause "${clause.slice(0, 110).trim()}…" names no permitted observation surface.`,
    );
  }
}

const step1 = lines.findIndex((line) => /^\s*- \[x\] Step 1\b/.test(line));
if (step1 === -1) {
  fail(`${brief} has no ticked Step 1 line.`);
} else if (!/preflight/i.test(stepText(step1, lines[step1]))) {
  fail(`${brief}:${step1 + 1} — the ticked Step 1 line does not record a preflight pass.`);
}

if (failures.length > 0) {
  for (const message of failures) console.error(message);
  console.error('preflight: FAIL — amend the brief and re-sign; dispatch is blocked, not gated.');
  process.exit(1);
}
console.log(
  `preflight: OK (${stepPaths} step paths, ${namedNegatives} named negatives, Step 1 records preflight)`,
);
