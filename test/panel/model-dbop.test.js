import { describe, it, expect } from 'vitest';
import { dbOpSentence } from '../../js/panel/model-dbop.js';
import { describeSnapshot } from '../../js/panel/model.js';
import { buildRegistry } from '../../js/sim/registry.js';

// DOCUMENTS: R3d unit pin for the database-hop sentence (finding 6-07 #4)
// — the four dbOpSentence branches with the B-6d WRITE_DOWN refusal and
// the fresh/stale SELECT ternary, plus the two composer call sites that
// surface the sentence (model.js stage 4, model-stage5-chain.js stage 5).
// Titles are manifest refs (PANEL slice tests + storymap PANEL-1) — do not
// reword.
describe('the database-hop sentence is pinned — the four dbOpSentence branches including the WRITE_DOWN refusal, with the fresh/stale SELECT ternary pinned both ways', () => {
  it('the WRITE_DOWN branch mints the refusal sentence and never a successful WRITE', () => {
    const refusal = dbOpSentence('WRITE_DOWN');
    expect(refusal).toBe('Database WRITE FAILED @ Primary (10.30) — primary down, nothing written');
    expect(refusal).toContain('WRITE FAILED');
    expect(refusal).toContain('nothing written');
    // NAMED NEGATIVE: the refusal is not the WRITE branch's success story
    // — no "replica lags" token and no bare WRITE frame anywhere in it.
    expect(refusal).not.toContain('replica lags');
    expect(refusal).not.toMatch(/^Database WRITE @/);
  });

  it('the WRITE branch names the primary and the replica lag', () => {
    expect(dbOpSentence('WRITE')).toBe('Database WRITE @ Primary (10.30) — replica lags 3t');
    expect(dbOpSentence('WRITE', { primary: '10.99', lag: 7 })).toBe(
      'Database WRITE @ Primary (10.99) — replica lags 7t',
    );
  });

  it('the SELECT ternary is pinned both ways — fresh vs STALE', () => {
    const fresh = dbOpSentence('SELECT');
    const stale = dbOpSentence('SELECT', { stale: true });
    expect(fresh).toBe('Database SELECT @ Replica (10.31) — fresh');
    expect(stale).toBe('Database SELECT @ Replica (10.31) — STALE (lag 3t)');
    // NAMED NEGATIVE: the two branches return different strings — a
    // one-way pin lets the other branch rot.
    expect(fresh).not.toBe(stale);
    expect(dbOpSentence('SELECT', { stale: true, replica: '10.99', lag: 9 })).toBe(
      'Database SELECT @ Replica (10.99) — STALE (lag 9t)',
    );
  });

  it('an unknown dbOp falls to the warm-cache SKIP sentence — never empty, never a throw', () => {
    for (const dbOp of ['SKIP', 'UPSERT', null, undefined, '']) {
      const sentence = dbOpSentence(dbOp);
      expect(sentence).toBe('Database SKIP — warm cache HIT (10.20)');
      expect(sentence.length).toBeGreaterThan(0);
      expect(() => dbOpSentence(dbOp)).not.toThrow();
    }
    expect(dbOpSentence('SKIP', { cacheAddress: '10.99' })).toBe(
      'Database SKIP — warm cache HIT (10.99)',
    );
  });

  it('the stage-4 and stage-5 trace composers surface the WRITE_DOWN refusal through the shared seam', () => {
    const refusal = 'Database WRITE FAILED @ Primary (10.30) — primary down, nothing written';
    const loadBalancer = {
      address: '10.1',
      algorithm: 'round-robin',
      backends: ['10.11', '10.12'],
      nextBackend: '10.11',
      forwarded: 2,
      lastTarget: '10.11',
      perBackend: { 10.11: 1, 10.12: 1 },
    };
    const cache = {
      address: '10.20',
      ttlTicks: 10,
      hits: 0,
      misses: 1,
      sets: 0,
      evictions: 0,
      lastLookup: { key: '/about', status: 'MISS', atTick: 2 },
      entries: [],
    };
    const database = {
      primaryAddress: '10.30',
      replicaAddress: '10.31',
      replicationLagTicks: 3,
      reads: 1,
      writes: 0,
      staleReads: 0,
      replicated: 0,
      lastOp: { op: 'WRITE_DOWN', target: '10.30', key: '/about', atTick: 2 },
      pendingReplication: 0,
      rows: [],
    };
    const servers = [
      { address: '10.11', queueDepth: 0, served: 1, queue: [] },
      { address: '10.12', queueDepth: 0, served: 1, queue: [] },
    ];
    // Stage 4: the database hop rides the 7-hop chain at hop 5.
    const stage4 = {
      stage: 4,
      tick: 2,
      users: 5,
      serverAddress: '10.1',
      queueDepth: 0,
      served: 2,
      avgLatencyTicks: 1,
      registry: buildRegistry(4),
      loadBalancer,
      cache,
      database,
      servers,
      trace: {
        hop: 5,
        method: 'POST',
        path: '/about',
        request: 'POST /about',
        targetServer: '10.12',
        cacheStatus: 'MISS',
        dbOp: 'WRITE_DOWN',
        dbStale: false,
        response: '503 write refused — primary down',
        status: 503,
        body: 'write refused — primary down',
        routeId: 'about',
      },
    };
    expect(describeSnapshot(stage4).hopStatus).toBe(`Hop 5/7: ${refusal}`);
    // Stage 5: the synchronous chain's database hop sits at hop 4 of 8.
    const stage5 = {
      ...stage4,
      stage: 5,
      registry: buildRegistry(5),
      workerQueue: {
        address: '10.40',
        workerAddress: '10.41',
        jobDurationTicks: 2,
        enqueued: 0,
        completed: 0,
        activeJob: null,
        pendingJobs: [],
        lastJobResult: null,
      },
      trace: {
        ...stage4.trace,
        hop: 4,
        request: 'POST /about',
        targetServer: '10.11',
        asyncJob: false,
      },
    };
    expect(describeSnapshot(stage5).hopStatus).toBe(`Hop 4/8: ${refusal}`);
  });
});
