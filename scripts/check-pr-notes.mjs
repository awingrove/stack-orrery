// check-pr-notes — DOCUMENTS: checks a GitHub PR body against the kit's
// PR-NOTES.md shape: the decision half on top (five named sections) with the
// full audit trail collapsed in a record block. A body that requires the
// glossary to have read anything is unreviewable, so this fails with the
// missing section names, not vibes. The Review path's backticked file
// pointers are validated against the repository: a dead pointer makes the
// review path a red herring.
import { existsSync } from 'node:fs';

const SECTIONS = ['TL;DR', 'Review path', 'Decisions needed', 'Risk map', 'Verification'];

// Path-like tokens use guard-plan-ticks.mjs's rule: no spaces, not starting
// with http, and starting with a dot, ending with a slash, or ending in a
// 1-8 character file extension. Tokens that look like commands (they contain
// spaces) and every other section text are ignored. Existence is checked
// against the current working directory (in CI the checkout is the pull
// request's merge result).
const PATH_TOKEN = /`([^`]+)`/g;
const looksLikePath = (t) =>
  !t.includes(' ') &&
  !t.startsWith('http') &&
  (t.startsWith('.') || t.endsWith('/') || /\.[A-Za-z0-9]{1,8}$/.test(t));

// The section is the text between the `### Review path` heading and the next
// heading; a body without that heading has no pointers to check here (the
// missing-section failure covers it).
function reviewPathSection(text) {
  const heading = /^### Review path\b.*$/m.exec(text);
  if (!heading) return null;
  const rest = text.slice(heading.index + heading[0].length);
  const next = /^#{1,6}[ \t]/m.exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

const body = process.env.PR_BODY ?? '';
if (!body.trim()) {
  console.error('check-pr-notes: PR_BODY is empty — no PR notes to check.');
  process.exit(1);
}

const missing = SECTIONS.filter(
  (name) => !new RegExp(`^### ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'm').test(body),
);

const summarySpans = body.match(/<summary[^>]*>[\s\S]*?<\/summary>/gi) ?? [];
const namesRecord = summarySpans.some((span) => /record/i.test(span));
const hasRecord = /<details/i.test(body) && namesRecord;

const failures = [];
if (missing.length > 0) failures.push(`missing section(s): ${missing.join(', ')}`);
if (!hasRecord) {
  failures.push('missing collapsed record block (<details><summary>Record …)');
}

const reviewSection = reviewPathSection(body);
if (reviewSection !== null) {
  for (const tok of reviewSection.matchAll(PATH_TOKEN)) {
    const pointer = tok[1];
    if (!looksLikePath(pointer)) continue;
    if (!existsSync(pointer)) {
      failures.push(`review path names \`${pointer}\` but it does not exist in the repository`);
    }
  }
}

if (failures.length > 0) {
  for (const f of failures) console.error(`check-pr-notes: ${f}`);
  console.error(
    'check-pr-notes: factory-kit PR-NOTES.md — decision half on top, record ' +
      'collapsed; a body that requires the glossary to have read anything is ' +
      'unreviewable.',
  );
  process.exit(1);
}
console.log('check-pr-notes: OK (five decision sections + collapsed record block present)');
