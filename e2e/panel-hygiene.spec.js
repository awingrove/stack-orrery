import { test, expect } from '@playwright/test';

// Chrome and URL-state spec (split from e2e/panel.spec.js by the R5a brief,
// the teaching.spec.js precedent): the legend drawer, control titles, and
// URL deep-link state. Titles are manifest ref keys (PANEL-1) — moved
// byte-identical.

// Teaching correctness: the HUD legend drawer explains the tick clock, the
// cache stats trio, the Ring 3 site chips, and the wire-lane labels.
test('should open the legend drawer and read the tick = 100 ms mapping and lane labels', async ({
  page,
}) => {
  await page.goto('/panel.html');

  const drawer = page.getByTestId('legend-panel');
  await expect(drawer).toBeHidden();
  await page.getByTestId('legend-toggle').click();
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText('tick = 100 ms');
  await expect(drawer).toContainText('TICK_MS = 100');
  await expect(drawer).toContainText('Hits / Misses / TTL-remaining');
  await expect(drawer).toContainText('site');
  await expect(drawer).toContainText('request =>');
  await expect(drawer).toContainText('<- response');
  await expect(drawer).toContainText('enqueue =>');
  await expect(drawer).toContainText('write =>');

  await page.getByTestId('legend-toggle').click();
  await expect(drawer).toBeHidden();
});

// Every trace, camera, and load control carries a non-empty title attribute
// (DESIGN.md Do rule: the learner should not have to guess the control).
test('should give every trace, camera, and load control a non-empty title', async ({ page }) => {
  await page.goto('/panel.html');

  const ids = [
    'btn-url-go',
    'btn-play-request',
    'btn-next-hop',
    'start-button',
    'step-button',
    'btn-zoom-fit',
    'btn-zoom-in',
    'btn-zoom-out',
  ];
  for (const id of ids) {
    const title = await page.getByTestId(id).getAttribute('title');
    expect(title, `${id} title`).not.toBeNull();
    expect(title.trim().length, `${id} title`).toBeGreaterThan(0);
  }
});

// URL deep-links restore the panel state on load; stage/slider commits then
// rewrite the URL in place (history.replaceState — no history spam).
test('should deep-link ?stage=5&users=30 to stage 5 with 30 browsers', async ({ page }) => {
  await page.goto('/panel.html?stage=5&users=30');
  await expect(page.getByTestId('stage-pill-5')).toHaveAttribute('aria-current', 'true');
  await expect(page.getByTestId('node-queue')).toBeVisible();
  await expect(page.getByTestId('user-dots').locator('> *')).toHaveCount(30);
  await page.getByTestId('stage-pill-2').click(); // URL tracks: stage=2&users=30
  await expect(page).toHaveURL(/stage=2&users=30/);
});

// Negative-case pin: unknown ?stage=9 falls back to Stage 1 — no crash, no
// console error, and no pill is half-selected (stage 9 is not shipped).
test('should fall back to stage 1 on unknown ?stage=9 without errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.goto('/panel.html?stage=9');
  await expect(page.getByTestId('stage-pill-1')).toHaveAttribute('aria-current', 'true');
  await expect(page.getByTestId('server-address')).toHaveText('10.1');
  expect(errors).toEqual([]);
});

// CHECKS: unchanged leaf text nodes stay untouched across ticks so active
// text selection inside #browser-rendered-body survives a crowd step.
test('should preserve unchanged text selection inside browser response across ticks', async ({
  page,
}) => {
  await page.goto('/panel.html');

  const selected = await page.evaluate(() => {
    const el = document.getElementById('browser-rendered-body');
    const range = document.createRange();
    range.selectNodeContents(el);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    return sel.toString();
  });
  expect(selected.length).toBeGreaterThan(0);

  await page.getByTestId('step-button').click();
  await expect(page.getByTestId('tick')).toHaveText('1');
  const afterTick = await page.evaluate(() => window.getSelection().toString());
  expect(afterTick).toBe(selected);
});
