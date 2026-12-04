import { describe, it, expect, vi } from 'vitest';

// DOCUMENTS: R3d unit pin for the journey-log store (finding 6-07 #3) —
// consecutive-emission dedupe, the 20-entry cap, the hop>0-conditioned
// relabel, and getRunEntries's fresh copies. The module touches document
// only inside renderJourney, so each test installs a minimal
// globalThis.document stub and imports a fresh store instance
// (vi.resetModules). Assertions pin the STORE through getRunEntries; the
// rendered <li> list is e2e-owned (e2e/panel.spec.js) — no assertion reads
// stub-rendered text (DL-8). Titles are manifest refs (PANEL slice tests +
// storymap PANEL-1) — do not reword.
const stubDocument = () => {
  globalThis.document = {
    getElementById: () => ({ replaceChildren() {} }),
    createElement: () => ({ className: '', textContent: '' }),
  };
};

const freshStore = async () => {
  vi.resetModules();
  stubDocument();
  return import('../../js/panel/journey-log.js');
};

describe('the journey log store keeps runs honest — consecutive-emission dedupe, the 20-entry cap, run-denominator relabeling, and compare-tray copies that later trims cannot rewrite', () => {
  it('consecutive identical emissions are dropped and the cap keeps the 20 newest entries', async () => {
    const store = await freshStore();
    // The dedupe is consecutive-only: an identical label+text re-emission
    // right after the original is dropped even under a new run id.
    store.addToJourney('hop 1/4', 'frame a', { run: 1, hop: 1 });
    store.addToJourney('hop 1/4', 'frame a', { run: 2, hop: 1 });
    expect(store.getRunEntries(1)).toHaveLength(1);
    expect(store.getRunEntries(2)).toEqual([]);
    // NAMED NEGATIVE: after a different emission the same label+text IS
    // logged again — the dedupe only compares against the last emission.
    store.addToJourney('hop 2/4', 'frame b', { run: 3, hop: 2 });
    store.addToJourney('hop 1/4', 'frame a', { run: 4, hop: 1 });
    expect(store.getRunEntries(4)).toHaveLength(1);
    // Cap: 25 further distinct emissions put 28 entries in the store —
    // the bottom tail is trimmed so the 20 newest runs survive.
    for (let run = 5; run <= 29; run += 1) {
      store.addToJourney('hop 1/4', `frame r${run}`, { run, hop: 1 });
    }
    for (const trimmed of [1, 3, 4, 5, 9]) {
      expect(store.getRunEntries(trimmed)).toEqual([]);
    }
    for (const kept of [10, 15, 29]) {
      expect(store.getRunEntries(kept)).toHaveLength(1);
    }
  });

  it("relabelRun rewrites one run's hop denominators to the final count and mints nothing from crowd ticks", async () => {
    const store = await freshStore();
    // An NX-shaped run emits its estimate (`hop 1/9`) before the answer
    // proves the run ends at 2; the final hop relabels the run.
    store.addToJourney('hop 1/9', 'frame a', { run: 10, hop: 1 });
    store.addToJourney('hop 2/9', 'frame b', { run: 10, hop: 2 });
    store.addToJourney('hop 1/9', 'frame d', { run: 12, hop: 1 });
    // CHECKS: the relabel is hop > 0-conditioned — a tick-only run (hop 0,
    // the crowd-tick shape panel.js emits) surfaces no store entries
    // before or after relabeling its own run; the relabel mints nothing
    // from it.
    store.addToJourney('tick 2', 'crowd frame', { run: 9 });
    expect(store.getRunEntries(9)).toEqual([]);
    store.relabelJourneyRun(9, 2);
    expect(store.getRunEntries(9)).toEqual([]);
    // The relabeled run's denominators rewrite; another run's estimate
    // stays byte-identical.
    store.relabelJourneyRun(10, 2);
    expect(store.getRunEntries(10)).toEqual([
      { label: 'hop 1/2', text: 'frame a', run: 10, hop: 1 },
      { label: 'hop 2/2', text: 'frame b', run: 10, hop: 2 },
    ]);
    expect(store.getRunEntries(12)).toEqual([
      { label: 'hop 1/9', text: 'frame d', run: 12, hop: 1 },
    ]);
    // A mixed run (tick + hop entries sharing one run id) relabels only
    // its hop entries — the surfaced list keeps its shape.
    store.addToJourney('tick 3', 'crowd frame', { run: 11 });
    store.addToJourney('hop 1/9', 'frame c', { run: 11, hop: 1 });
    store.relabelJourneyRun(11, 2);
    expect(store.getRunEntries(11)).toEqual([
      { label: 'hop 1/2', text: 'frame c', run: 11, hop: 1 },
    ]);
  });

  it('getRunEntries hands out fresh copies that later trims and relabels cannot rewrite', async () => {
    const store = await freshStore();
    // Capture at completion: run 20 rides the NX estimate shape.
    store.addToJourney('hop 1/9', 'frame a', { run: 20, hop: 1 });
    store.addToJourney('hop 2/9', 'frame b', { run: 20, hop: 2 });
    const captured = store.getRunEntries(20);
    expect(captured.map((entry) => entry.hop)).toEqual([1, 2]);
    // Fresh copies: mutating the handed-out array leaves the store's own
    // read untouched.
    captured[0].label = 'mutated';
    const reread = store.getRunEntries(20);
    expect(reread[0].label).toBe('hop 1/9');
    // Later trims: 25 further emissions put 27 entries in the store — the
    // cap keeps the 20 newest runs and run 20 is trimmed out entirely.
    for (let run = 21; run <= 45; run += 1) {
      store.addToJourney('hop 1/4', `frame r${run}`, { run, hop: 1 });
    }
    expect(store.getRunEntries(20)).toEqual([]);
    // Later relabels: a surviving run's relabel rewrites the store...
    store.relabelJourneyRun(30, 5);
    expect(store.getRunEntries(30)[0].label).toBe('hop 1/5');
    // ...and the capture rides its own snapshot — byte-identical and
    // hop-ascending (the B-5 compare-tray pin).
    expect(reread).toEqual([
      { label: 'hop 1/9', text: 'frame a', run: 20, hop: 1 },
      { label: 'hop 2/9', text: 'frame b', run: 20, hop: 2 },
    ]);
  });
});
