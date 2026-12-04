import { describe, it, expect } from 'vitest';
import { createEngine } from '../../js/sim/engine.js';
import { FAULTS, flipFault, faultStateIn, warnKind } from '../../js/panel/fault-console.js';

// DOCUMENTS: R3d unit pin for the fault console's pure core (finding 6-07
// #2) — the FAULTS registry per stage, the per-kind reader/writer dispatch
// over the engine's fail-loud setters, and the down-convention default.
// Titles are manifest refs (PANEL slice tests + storymap PANEL-1) — do not
// reword.
describe('the fault console reads and writes real component state — the FAULTS registry per stage, five-kind flipFault round-trips through the engine setters, and the down-convention default', () => {
  it("every stage's fault registry entry names the id, switch, chip, card, and address the rail renders", () => {
    const expected = {
      1: {
        id: 'webserver-down',
        switchId: 'fault-toggle-webserver',
        chipId: 'fault-state-webserver',
        cardId: 'node-webserver',
        serverAddress: '10.1',
      },
      2: {
        id: 'backend-10-12-down',
        switchId: 'fault-toggle-backend-10-12',
        chipId: 'fault-state-backend-10-12',
        cardId: 'node-webserver-2',
        serverAddress: '10.12',
      },
      3: {
        id: 'cache-bypassed',
        switchId: 'fault-toggle-cache',
        chipId: 'fault-state-cache',
        cardId: 'node-cache',
        serverAddress: '10.20',
      },
      4: {
        id: 'primary-down',
        switchId: 'fault-toggle-primary',
        chipId: 'fault-state-primary',
        cardId: 'node-db',
        serverAddress: '10.30',
      },
      5: {
        id: 'worker-crashed',
        switchId: 'fault-toggle-worker',
        chipId: 'fault-state-worker',
        cardId: 'node-worker',
        serverAddress: '10.41',
      },
      6: {
        id: 'dns-dropped',
        switchId: 'fault-toggle-dns',
        chipId: 'fault-state-dns',
        cardId: 'node-dns',
      },
    };
    for (const stage of [1, 2, 3, 4, 5, 6]) {
      expect(FAULTS[stage]).toHaveLength(1);
      const [entry] = FAULTS[stage];
      for (const [field, value] of Object.entries(expected[stage])) {
        expect(entry[field]).toBe(value);
      }
    }
    // Adjudicated 2026-12-04: the B-6f record drop names no address — the
    // stage-6 entry carries no serverAddress at all.
    expect(FAULTS[6][0]).not.toHaveProperty('serverAddress');
  });

  it("flipFault round-trips all five kinds through the engine's fail-loud setters and faultStateIn reads the component record back", () => {
    const cases = [
      { stage: 1, kind: 'down' },
      { stage: 3, kind: 'bypass' },
      { stage: 4, kind: 'primary' },
      { stage: 5, kind: 'worker' },
      { stage: 6, kind: 'dropped' },
    ];
    for (const { stage, kind } of cases) {
      const engine = createEngine({ stage });
      const [fault] = FAULTS[stage];
      expect(fault.kind).toBe(kind);
      expect(faultStateIn(engine.snapshot(), fault)).toBe(false);
      flipFault(engine, fault, true);
      expect(faultStateIn(engine.snapshot(), fault)).toBe(true);
      flipFault(engine, fault, false);
      expect(faultStateIn(engine.snapshot(), fault)).toBe(false);
    }
  });

  it('warn treatment covers bypass and dropped only — down, primary, and worker keep the danger pair', () => {
    expect(warnKind('bypass')).toBe(true);
    expect(warnKind('dropped')).toBe(true);
    // NAMED NEGATIVE: warnKind('down') is false — the warn pair stays off
    // the danger kinds.
    expect(warnKind('down')).toBe(false);
    expect(warnKind('primary')).toBe(false);
    expect(warnKind('worker')).toBe(false);
  });

  it('an unknown kind falls through to the down convention keyed on serverAddress', () => {
    const engine = createEngine({ stage: 1 });
    const mystery = { id: 'mystery-fault', kind: 'mystery', serverAddress: '10.1' };
    expect(faultStateIn(engine.snapshot(), mystery)).toBe(false);
    flipFault(engine, mystery, true);
    const snapshot = engine.snapshot();
    expect(faultStateIn(snapshot, mystery)).toBe(true);
    // CHECKS: the reader consults the snapshot's component record only —
    // the console's own metadata (id/label/kind strings) is not state, so
    // the flag lives on the addressed server's record and reads back
    // through it.
    expect(snapshot.servers.find((s) => s.address === '10.1').down).toBe(true);
    flipFault(engine, mystery, false);
    expect(faultStateIn(engine.snapshot(), mystery)).toBe(false);
  });

  it('the fail-loud setters throw instead of silently mis-flipping', () => {
    const engine = createEngine({ stage: 1 });
    expect(() =>
      flipFault(engine, { id: 'ghost', kind: 'down', serverAddress: '10.99' }, true),
    ).toThrow(/no server at mini-IP 10\.99/);
    // A DNS drop routed on a stage without a DNS component fails loud too.
    expect(() => flipFault(engine, { id: 'drop', kind: 'dropped' }, true)).toThrow(
      /stage 1 has no DNS/,
    );
    // CHECKS: both refusals leave the snapshot untouched — no fault is
    // recorded on the wrong component, and the stage's own fault row still
    // reads off.
    expect(faultStateIn(engine.snapshot(), { kind: 'down', serverAddress: '10.99' })).toBe(false);
    expect(faultStateIn(engine.snapshot(), FAULTS[1][0])).toBe(false);
  });
});
