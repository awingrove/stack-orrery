// cockpit — factory cockpit instruments, mechanically computed (factory-cockpit
// plan, calibration step). Reads only environment variables and git; posts
// nothing itself. The workflow (.github/workflows/cockpit.yml) runs this from
// the pull request's base checkout, so ./.github/cockpit-paths.yml is the
// base-branch list by construction; pull-request-controlled values arrive as
// environment variables and are treated as untrusted data. A block written to
// --out-dir is the only side effect; the interpretation is the human's.
// The shared machinery lives in cockpit-lib.mjs; this file keeps the entry:
// the environment contract, the pull-request diff shape, and the block.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  decisionsSection,
  die,
  git,
  globToRegExp,
  readChangedPaths,
  readGate,
  readRejections,
  readSettings,
  readSupervision,
  testChurn,
} from './cockpit-lib.mjs';

const SETTINGS = '.github/cockpit-paths.yml';
const MAX_LISTED_PATHS = 20;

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

const settings = readSettings(SETTINGS);
const protectedRes = settings.protected.map((g) => globToRegExp(g));
const testPathRes = settings.test_paths.map((g) => globToRegExp(g));

const mergeBase = git(['merge-base', baseSha, headSha], 'the merge base').trim();
const changed = readChangedPaths(mergeBase, headSha);

// --- protected paths -------------------------------------------------------
const decisions = decisionsSection(prBody);
const protectedPaths = changed
  .filter(({ path }) => protectedRes.some((re) => re.test(path)))
  .map(({ path }) => ({
    path,
    named: decisions !== null && decisions.includes(path),
  }));

// --- test churn ------------------------------------------------------------
const testChanges = changed.filter(({ path }) => testPathRes.some((re) => re.test(path)));
const churn = testChurn(mergeBase, headSha, testChanges);

// --- gate: check runs on the head commit -----------------------------------
const gateLine = await readGate({ repository, sha: headSha, token: env.GITHUB_TOKEN });

// --- rejections: gate rejections that reached CI (backstop) -----------------
const rejections = await readRejections({
  repository,
  mergeBase,
  headSha,
  token: env.GITHUB_TOKEN,
});

// --- supervision: ledger entries this pull request adds or edits -----------
const supervision = readSupervision({
  ledgerPath: settings.ledger,
  headSha,
  mergeBase,
  decisions,
});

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
const rejectionsMd = rejections.checked
  ? [
      `- **Rejections:** ${rejections.count} build rejections reached CI (longest failing streak ${rejections.streak}; backstop — it reads only rejections that reached CI; local verify runs and declined pushes stay with the session extractor)`,
      ...listOr(rejections.failing, (sha) => `  - build failed: ${codeSpan(sha)}`),
    ]
  : [`- **Rejections:** not checked (${rejections.note})`];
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
  ...rejectionsMd,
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
  rejections,
  protected_paths: protectedPaths,
  test_churn: churn,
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
