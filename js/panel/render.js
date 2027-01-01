// DOCUMENTS: panel DOM renderer — translates engine snapshots and model
// labels into DOM updates (queues, route tables, cache entries, load
// balancer backend counters, and inspector panes). Stage topology and hop
// highlights live in render-stage.js; event wiring in panel.js.
import { describeSnapshot } from './model.js';
import { COMPONENT_SOURCE, EXCERPT_NOTE } from './inspector-source.js';
import { componentTitle, formatComponentState } from './inspector-state.js';
import { renderFilesystems } from './fs-editor.js';
import { updateMissions } from './missions-view.js';
import { updateFaultConsole } from './fault-console.js';
import { renderHopHighlights, renderDots, renderRingBrowsers } from './render-stage.js';

export const $ = (id) => document.getElementById(id);

export const els = {
  playRequest: $('btn-play-request'),
  nextHop: $('btn-next-hop'),
  hopStatus: $('hop-status'),
  method: $('req-method'),
  urlInput: $('url-input'),
  urlGo: $('btn-url-go'),
  statusBadge: $('browser-status-badge'),
  renderedBody: $('browser-rendered-body'),
  browserRoleName: $('browser-role-name'),
  browserIpChip: $('browser-ip-chip'),
  crowdCount: $('network-crowd-count'),
  lastFrame: $('network-last-frame'),
  lbNext: $('lb-next-backend'),
  lbBackend1: $('lb-backend-1'),
  lbBackend2: $('lb-backend-2'),
  serverIpChip: $('server-ip-chip'),
  queueList: $('server-queue-list'),
  queueBar: $('queue-bar'),
  servedRate: $('served-rate'),
  server2Address: $('server-2-address'),
  queueList2: $('server-2-queue-list'),
  queueBar2: $('queue-bar-2'),
  cacheStats: $('cache-stats'),
  cacheEntries: $('cache-entries-list'),
  dbStats: $('db-stats'),
  dbRows: $('db-rows-list'),
  queueStats: $('queue-stats'),
  queueJobs: $('queue-jobs-list'),
  workerStats: $('worker-stats'),
  inspectorTitle: $('inspector-title'),
  excerptNote: $('inspector-excerpt'),
  inspectorCode: $('inspector-code'),
  inspectorState: $('inspector-state'),
  exchange: $('exchange-inspector'),
};

// The journey state (#journey-log ordering, cap, relabels) and the B-5
// compare-tray snapshot accessor live in journey-log.js (guard-file-size
// split); render.js keeps the snapshot->DOM rendering below it.

function setText(el, value) {
  const next = String(value);
  if (el && el.textContent !== next) el.textContent = next;
}

function badgeClass(display) {
  if (!display) return '';
  return display.status >= 200 && display.status < 400 ? ' status-200' : ' status-err';
}

function renderQueueInto(container, queue) {
  if (queue.length === 0) {
    const hint = document.createElement('span');
    hint.className = 'queue-empty-hint';
    hint.textContent = 'queue empty';
    container.replaceChildren(hint);
    return;
  }
  container.replaceChildren(
    ...queue.map((q) => {
      const pill = document.createElement('span');
      pill.className = `queue-pill${q.isYou ? ' you-pill' : ''}`;
      pill.textContent = `${q.from}: ${q.request}`;
      return pill;
    }),
  );
}

function renderRoutes(matchedRouteId, snapshot) {
  const behindLb = snapshot.stage >= 2;
  const servedBy2 = behindLb && snapshot.lastExchange?.to === '10.12';
  for (const node of document.querySelectorAll('[data-file]')) {
    node.classList.toggle('matched-route', !servedBy2 && node.dataset.file === matchedRouteId);
  }
  for (const node of document.querySelectorAll('[data-file-2]')) {
    node.classList.toggle('matched-route', servedBy2 && node.dataset.file2 === matchedRouteId);
  }
}

// DOCUMENTS: DNS ledger rows, cache entries, and worker jobs all render as
// one `route-item` row per item (the Map on screen, not an aggregate); the
// callers only differ in the row text they build from their entry shape.
function renderRowsInto(container, rows, textOf) {
  container.replaceChildren(
    ...rows.map((row) => {
      const item = document.createElement('li');
      item.className = 'route-item';
      item.textContent = textOf(row);
      return item;
    }),
  );
}

// DOCUMENTS: Stage-6 HUD — DNS counters + ledger rows, Router tally, and
// the Stage-6b CDN edge counters + fill-ledger rows. The stage-6 nodes are
// JS-injected by stage6-registry.js, so their lookups stay lazy (same rule
// as render-stage.js's lane elements).
function renderStage6Hud(snapshot) {
  const labels = describeSnapshot(snapshot);
  const dnsStats = $('dns-stats');
  setText(dnsStats, labels.dnsStatsLabel);
  const dnsEntries = $('dns-entries-list');
  if (dnsEntries)
    renderRowsInto(
      dnsEntries,
      labels.dnsEntries,
      (e) => `${e.name} · ${e.target} · ttl ${e.ttlRemaining}t`,
    );
  const routerStats = $('router-stats');
  setText(routerStats, labels.routerStatsLabel);
  const cdnStats = $('cdn-stats');
  setText(cdnStats, labels.cdnStatsLabel);
  const cdnEntries = $('cdn-entries-list');
  if (cdnEntries)
    renderRowsInto(cdnEntries, labels.cdnEntries, (e) => `${e.path} · ttl ${e.ttlRemaining}t`);
}

// DOCUMENTS: database rows (Stage 4) render one row per primary key with
// both sides' versions; a row whose Replica lags Primary carries .you-pill
// until async replication completes (DESIGN.md db-rows-list).
function renderDbRows(rows) {
  els.dbRows.replaceChildren(
    ...rows.map((row) => {
      const item = document.createElement('li');
      item.className = `route-item${row.lagging ? ' you-pill' : ''}`;
      item.textContent = `${row.key} · P v${row.primaryVersion} · R v${row.replicaVersion}`;
      return item;
    }),
  );
}

// DOCUMENTS: Stage 5 worker-queue jobs render one row per pending job with
// its enqueue tick; the queue stats and worker HUD mirror the counters and
// the active job (DESIGN.md queue-jobs-list).
function renderJobsInto(container, jobs) {
  renderRowsInto(
    container,
    jobs,
    (job) => `#${job.jobId} · ${job.path} · queued @ tick ${job.queuedAtTick}`,
  );
}

function activeBrowserDisplay(snapshot, activeAddress) {
  const browsers = Array.isArray(snapshot.browsers) ? snapshot.browsers : [];
  const slot = browsers.find((b) => b.address === activeAddress) ?? browsers[0] ?? null;
  // The learner's own interactive browser keeps its dedicated clientBrowser
  // state on the snapshot; pool browsers carry theirs per-slot.
  if (slot && slot.address === '10.2') return snapshot.browserDisplay ?? null;
  return slot?.lastDisplay ?? null;
}

function browserName(address) {
  return address === '10.2'
    ? 'Browser (You)'
    : `Browser-${Number(String(address).split('.')[1]) - 1}`;
}

export function renderInspector(selectedComponent, currentSnapshot, browserAddress = '10.2') {
  const source = COMPONENT_SOURCE[selectedComponent];
  setText(els.inspectorTitle, componentTitle(currentSnapshot, selectedComponent, browserAddress));
  // CHECKS: finding 5-01 — the notice line under the component title names
  // EXCERPT_NOTE plus the entry's real file path on every mirror (the
  // workerqueue mirror omits the crashed/redelivery machinery; this label
  // is the honesty fix for THIS batch, and the drift vector retires only in
  // the follow-up fetch-render slice — option (c)).
  setText(els.excerptNote, `${EXCERPT_NOTE} ${source.file}`);
  setText(els.inspectorCode, source.code);
  if (currentSnapshot) {
    setText(
      els.inspectorState,
      formatComponentState(currentSnapshot, selectedComponent, browserAddress),
    );
  }
}

export function render(snapshot, selectedComponent, { layout, activeAddress = '10.2' } = {}) {
  const labels = describeSnapshot(snapshot);
  setText($('tick'), labels.tick);
  setText($('queue-depth'), labels.queueDepth);
  els.queueBar.style.width = labels.queueFill1;
  setText($('latency'), labels.latency);
  setText($('served'), labels.served);
  // The SERVED card's subordinate per-tick rate; the cumulative total above
  // stays untouched.
  setText(els.servedRate, labels.servedRate);
  setText($('users-count'), labels.users);
  setText($('server-address'), labels.server1Address);
  setText(els.serverIpChip, labels.server1Address);
  setText(els.exchange, labels.exchangeSummary);
  setText(els.hopStatus, labels.hopStatus);
  setText(els.crowdCount, `${labels.users} browsers`);
  setText(els.lastFrame, labels.networkLastFrame);
  const display = activeBrowserDisplay(snapshot, activeAddress);
  setText(els.browserRoleName, browserName(activeAddress));
  setText(els.browserIpChip, activeAddress);
  setText(
    els.renderedBody,
    display ? display.body : 'Send a request or step a hop to render a response.',
  );
  setText(els.statusBadge, display ? `${display.status} (${display.request})` : 'No response yet');
  const nextBadgeClass = `status-badge${badgeClass(display)}`;
  if (els.statusBadge.className !== nextBadgeClass) els.statusBadge.className = nextBadgeClass;
  renderQueueInto(els.queueList, snapshot.primaryQueue ?? []);
  renderQueueInto(els.queueList2, snapshot.servers?.[1]?.queue ?? []);
  // The filesystem rows rebuild from the snapshot each pass and must land
  // BEFORE renderRoutes() — fresh rows carry no .matched-route state of
  // their own, so the served-file highlight is re-applied after them.
  renderFilesystems(snapshot);
  renderRoutes(labels.matchedRouteId, snapshot);
  if (snapshot.stage >= 2) {
    setText(els.server2Address, labels.server2Address);
    els.queueBar2.style.width = labels.queueFill2;
    setText(els.lbNext, labels.lbNextBackend);
    setText(els.lbBackend1, labels.lbBackend1Label);
    setText(els.lbBackend2, labels.lbBackend2Label);
    const lastTarget = snapshot.loadBalancer?.lastTarget;
    els.lbBackend1.classList.toggle('matched-route', lastTarget === '10.11');
    els.lbBackend2.classList.toggle('matched-route', lastTarget === '10.12');
  }
  if (snapshot.stage >= 3 && snapshot.cache) {
    setText(els.cacheStats, labels.cacheStatsLabel);
    renderRowsInto(
      els.cacheEntries,
      labels.cacheEntries,
      (e) => `${e.key} · ttl ${e.ttlRemaining}t`,
    );
  }
  if (snapshot.stage >= 4 && snapshot.database) {
    setText(els.dbStats, labels.dbStatsLabel);
    renderDbRows(labels.dbRows);
  }
  if (snapshot.stage >= 5 && snapshot.workerQueue) {
    setText(els.queueStats, labels.queueStatsLabel);
    setText(els.workerStats, labels.workerStatsLabel);
    renderJobsInto(els.queueJobs, labels.queueJobs);
  }
  if (snapshot.stage >= 6 && snapshot.dns) {
    renderStage6Hud(snapshot);
  }
  // DOCUMENTS: the missions section (B-2) rides this per-snapshot call —
  // the same existing hook renderFilesystems uses — with panel.js at its
  // 300-line cap; stage switches are detected inside missions-view from
  // the snapshot's stage. The B-6 fault console rides the same hook: its
  // chips and the down card's DOWN chip read every fresh snapshot.
  updateMissions(snapshot);
  updateFaultConsole(snapshot);
  renderHopHighlights(snapshot, selectedComponent);
  renderDots(snapshot.users);
  renderRingBrowsers(layout?.browserSlots ?? [], activeAddress);
  // The headline is snapshot-derived (componentTitle), so it follows every
  // stage switch and compact-browser expansion too, not just tab clicks.
  setText(els.inspectorTitle, componentTitle(snapshot, selectedComponent, activeAddress));
  setText(els.inspectorState, formatComponentState(snapshot, selectedComponent, activeAddress));
}
