# Main View Area — Bug Review

**Scope:** `#orrery-viewport`, `.orrery-world`, `.orrery-svg`, `.camera-hud`, `.node-card`, `.wire-column`, and live render updates in `panel.html`.
**Method:** Static audit + live Playwright probes against `scripts/static-server.mjs` at `1280×800`, `900×800`, and `520×800`. Read-only review; no repo files modified.

**Fix status (2027-01-01):** #2 and #9 closed, #4 leaf-text half closed — all three on PR #56 (`fix/main-view-clip-and-fs-edit`). Remaining work confirmed as separate briefs (PR #56 decision 2): #4's list-diffing half (`renderCard` `replaceChildren`, `renderRingBrowsers` rebuild) and #1 (`WORLD_BOUNDS`/`MIN_ZOOM`, needs the camera.test.js pin decision) lead the queue; #3, #5–#8, #10–#14 stay open per the table below.

---

## Repo Constraints Affecting Fixes

- **File-size caps** (`scripts/guard-file-size.mjs`):
  - [viewport.js](../../js/panel/viewport.js): **300 / 300 lines** — any addition requires splitting (e.g. `viewport-input.js`).
  - [canvas.css](../../css/panel/canvas.css): **299 / 300 lines** — any addition requires moving rules (e.g. HUD/responsive rules into a new CSS file or `rail.css`/`panel.css`).
  - [panel.html](../../panel.html): **549 / 550 lines** — avoid growing markup; prefer updating existing attributes in place.
- **Pinned test contracts:**
  - `WORLD_BOUNDS` exact value pinned in [camera.test.js](../../test/panel/camera.test.js#L127).
  - Stage 1–4 `bounds` pinned in [camera.test.js](../../test/panel/camera.test.js#L154), [L218](../../test/panel/camera.test.js#L218), [L272](../../test/panel/camera.test.js#L272), [L353](../../test/panel/camera.test.js#L353).
  - Stage 5 `bounds` (`minY: -540, maxY: 540`) pinned in [layout-stage6.test.js](../../test/panel/layout-stage6.test.js#L88-L93).
  - `autoRefit` contract pinned in [camera.test.js](../../test/panel/camera.test.js#L78-L108).
- **CSP & design rules:** `addEventListener` only, no inline styles/handlers, palette tokens only (`DESIGN.md`).

---

## High Severity

### 1. Stage 6 default view & Fit clipped; outer nodes unreachable

- **Where:** [camera.js](../../js/panel/camera.js#L5-L10), [layout.js](../../js/panel/layout.js#L248-L267), [layout-stage6.js](../../js/panel/layout-stage6.js#L33-L71)
- **Symptom:** `MIN_ZOOM = 0.25` and `WORLD_BOUNDS = { minX: -3100, maxX: 600, minY: -900, maxY: 900 }`.
  - Stage 6 at default `ringGap = 400`: `node-browser` is at `x = -3600`, `node-dns` at `y = -1183`, `node-cdn` at `y = +1352` — all outside `WORLD_BOUNDS`, so camera cannot pan to center them.
  - Probe (`btn-zoom-fit`, Stage 6, `848×576` viewport): zoom floors at `25%`, clipping `node-browser` (`dxL: -49`), `node-dns` (`dyT: -26`), `node-cdn` (`dyB: -66`), `node-router` (`dyB: -31`).
  - At max `ringGap = 560`: Stage 4 (`minX = -3360`), Stage 5 (`minX = -3920`), and Stage 6 (`minX = -5040`, `y = -1657..1893`) all exceed `WORLD_BOUNDS`.
- **Fix status:** **Further investigation needed.** Expanding `WORLD_BOUNDS` (e.g. to cover `9 * 560 = 5040` horizontally and `±2100` vertically) and lowering `MIN_ZOOM` (e.g. `0.1`–`0.12`) is straightforward mechanically, _but_ changes the pinned `WORLD_BOUNDS` test in [camera.test.js](../../test/panel/camera.test.js#L127) and raises a UX/design question: at `12%` zoom, Stage 6 cards become unreadable thumbnails. Better options to evaluate:
  - Derive pan clamp from current `layout.bounds` (with margin) instead of a fixed global `WORLD_BOUNDS`.
  - Allow lower `MIN_ZOOM` (e.g. `0.12`) for Fit _or_ tighten Stage 6 ring layout/spacing rather than scaling 9×`ringGap` linearly.

### 2. Stage 6 Ring 9 clips SVG canvas at max `ringGap`

- **Where:** [canvas.css](../../css/panel/canvas.css#L31-L41), [panel.html](../../panel.html#L150-L155)
- **Symptom:** `.orrery-svg` is `9600×9600` (`left: -4800px; top: -4800px; viewBox="-4800 -4800 9600 9600"`). Comment still references Stage 6's old 8-ring max (`r8 = 8 * 560 = 4480`). After Stage 6b added Ring 9, max radius is `9 * 560 = 5040`, clipping all four edges (`maxR: 5040` vs `±4800` viewBox).
- **Suggested fix (obvious):** Widen SVG box & `viewBox` to `±5200` (`10400×10400`) — or compute/pad to `9 * 560 + 160 = 5200` and update the stale comment in `canvas.css`.
  - `panel.html`: `viewBox="-5200 -5200 10400 10400"` (same line count).
  - `canvas.css`: `left: -5200px; top: -5200px; width: 10400px; height: 10400px;`.

### 3. Wheel zoom ignores magnitude, zooms out on horizontal scroll, intercepts HUD

- **Where:** [viewport.js](../../js/panel/viewport.js#L209-L222)
- **Symptom:**
  - `const factor = e.deltaY < 0 ? zoomStep : 1 / zoomStep;`
  - Pure horizontal scroll (`deltaY === 0`) evaluates false → zooms **out** (probe: `mouse.wheel(120, 0)` changed `44%` → `37%`).
  - Micro trackpad event jumps a full `1.2×` step (probe: `mouse.wheel(0, -1)` changed `44%` → `53%`). Trackpads / macOS pinch (`ctrlKey: true`) slam straight to `MIN_ZOOM` / `MAX_ZOOM`.
  - Hovering `.camera-hud` and scrolling zooms the canvas (probe: `44%` → `53%`).
  - Always calls `e.preventDefault()`, trapping page scroll even at zoom limits.
- **Suggested fix (split out of `viewport.js` due to 300-line cap):**
  - Ignore HUD targets and zero vertical delta:
    ```js
    if (e.target.closest('.camera-hud')) return;
    if (e.deltaY === 0) return;
    ```
  - Normalize `deltaY` by `deltaMode` (lines → `×16`, pages → `×viewportHeight`) and scale exponent smoothly instead of binary sign:
    ```js
    const dy =
      e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * rect.height : e.deltaY;
    const step = Math.log(zoomStep);
    const sensitivity = e.ctrlKey ? 0.03 : 0.01;
    const factor = Math.exp(-dy * sensitivity * (step / Math.log(1.2)));
    ```
  - Check whether `nextZoom === camera.zoom` before calling `e.preventDefault()`, _or_ confirm whether keeping scroll trapped over the canvas is preferred for UX.
  - **Note:** Exact feel of `sensitivity` needs a quick manual check on mouse wheel + trackpad + macOS pinch. Also verify `e2e/orrery-plane.spec.js` and `e2e/camera-drawer.spec.js` — `mouse.wheel(0, -120)` must still produce a visible zoom delta.

### 4. Every sim tick wipes active text selection inside node cards

- **Where:** [render.js](../../js/panel/render.js#L60-L137), [render.js](../../js/panel/render.js#L199-L250), [fs-editor.js](../../js/panel/fs-editor.js#L140-L150), [render-stage.js](../../js/panel/render-stage.js#L114-L141)
- **Symptom:** Unconditional `el.textContent = next` and `container.replaceChildren(...)` destroy DOM text nodes every 100 ms when `Start` is running, even when the rendered value did not change.
  - Probe (`step-button` tick):
    - `#server-fs-list .fs-body`: `"Welcome to the home page"` → `""`
    - `#browser-rendered-body`: `"Send a request or st"` → `""`
  - Recreating `.fs-edit` and `.browser-compact` elements every tick can also drop clicks/hover between `pointerdown` and `pointerup`.
- **Suggested fix (obvious for text nodes; partial investigation for list diffing):**
  - Add a tiny helper in `render.js` for all leaf text writes:
    ```js
    function setText(el, value) {
      if (el && el.textContent !== value) el.textContent = value;
    }
    ```
  - For lists (`renderQueueInto`, `renderRowsInto`, `renderDbRows`, `renderFilesystems`, `renderRingBrowsers`), guard against rebuilding when the serialized key/content is unchanged, or key/patch existing `<li>`/`<button>` nodes in place instead of `replaceChildren(...)` unconditionally.
  - **Further investigation needed** on whether `renderFilesystems` should pause row replacement only when content matches or also while a row holds active text selection.

---

## Medium Severity

### 5. `.camera-hud` overflows `#orrery-viewport` on narrow screens

- **Where:** [canvas.css](../../css/panel/canvas.css#L66-L76)
- **Symptom:** No `flex-wrap` or `max-width`. At `520×800` window width, `#orrery-viewport` is `488px` wide (`x: 16..504`) while `.camera-hud` is `657px` wide (`x: -165..493`), overflowing the left edge by `181px`.
- **Suggested fix (obvious — place in a new CSS file or `panel.css` to respect `canvas.css` 300-line cap):**
  ```css
  .camera-hud {
    left: 0.65rem;
    max-width: calc(100% - 1.3rem);
    flex-wrap: wrap;
    justify-content: flex-end;
  }
  ```
  Verify wrapped HUD height doesn't cover the top-right node cards on Stage 1 at `≤ 600px`.

### 6. Keyboard handler intercepts `Ctrl`/`Meta`/`Alt` shortcuts & inverted arrow pan

- **Where:** [viewport.js](../../js/panel/viewport.js#L23-L28), [viewport.js](../../js/panel/viewport.js#L224-L243)
- **Symptom:**
  - No modifier guard: probe pressed `Control+0` on focused viewport and reset canvas zoom `53%` → `44%`. Same for `Ctrl`/`Meta` `+`, `=`, `-`, arrows.
  - `KEY_PANS` maps `ArrowRight: [PAN_PX, 0]` → `panCamera` subtracts `dxScreen / zoom` from `cam.x`, shifting world right (`translate(702px, ...)` → `translate(750px, ...)`) — opposite of standard camera/map navigation where `ArrowRight` moves the camera view right.
- **Suggested fix (obvious):**
  - Bail on modifiers right after the input guard:
    ```js
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    ```
  - Flip `KEY_PANS` signs if camera-relative navigation is intended (confirm desired mental model first: drag-direction vs camera-direction; camera-direction is standard for arrow keys):
    ```js
    const KEY_PANS = {
      ArrowLeft: [PAN_PX, 0],
      ArrowRight: [-PAN_PX, 0],
      ArrowUp: [0, PAN_PX],
      ArrowDown: [0, -PAN_PX],
    };
    ```

### 7. No viewport/window resize handling

- **Where:** [viewport.js](../../js/panel/viewport.js)
- **Symptom:** No `resize` listener or `ResizeObserver`. Resizing `1280×800` → `900×800` leaves `#orrery-world` transform unchanged (`translate(702px, 287px) scale(0.4426)`), so camera center drifts until the next manual action.
- **Suggested fix (obvious):**
  - Observe `viewportEl` via `ResizeObserver` and call `apply()` (re-centers camera with current `viewSize()` without overriding manual zoom/pan):
    ```js
    const resizeObserver = new ResizeObserver(() => apply());
    resizeObserver.observe(viewportEl);
    ```
  - Note: confirm `apply()` before first `camera` assignment cannot occur (safe here because `syncLayout()` initializes `camera` before returning).

### 8. Changing `#users-slider` resets manual zoom on Stage 5/6

- **Where:** [viewport.js](../../js/panel/viewport.js#L148-L156)
- **Symptom:** `prevUsers !== lastUsers` calls `autoRefit.rearm()`. On Stage 5/6 (where `worldExceedsViewport` stays true even at `MIN_ZOOM`), adjusting `users-slider` immediately snaps the camera back to Fit. Probe (Stage 6): zoomed to `36%`, moved slider to `6` → snapped to `25%`.
- **Fix status:** **Further investigation needed.** This behavior is partially tied to the documented `autoRefit` contract in [camera.js](../../js/panel/camera.js#L69-L90) and [camera.test.js](../../test/panel/camera.test.js#L78-L108) ("only a stage or user-count change re-arms it"). Options to decide:
  - Only re-arm when `layout.bounds` actually grows (changing `users` from `5` to `6` doesn't change `bounds` at all!).
  - Or only auto-refit on stage switches / when user count actually pushes a slot outside the viewport.

### 9. `.fs-edit` pencil button overlaps `.fs-body` text with transparent background

- **Where:** [nodes.css](../../css/panel/nodes.css#L116-L129)
- **Symptom:** `.fs-edit` is `position: absolute; right: 0.4rem; background: none;`. Probe confirmed `bodyRight: 619 > editLeft: 612`, `editBg: rgba(0, 0, 0, 0)` — pencil draws directly over file body text on hover/focus.
- **Suggested fix (obvious):**
  - Give `.fs-edit` a surface fill (`background: var(--surface)`) and reserve space on hover/focus (`padding-right: 1.4rem` on `.fs-list .route-item:hover .fs-body` / `:focus-within .fs-body`), or switch `.fs-list .route-item` to a 3-column grid (`max-content minmax(0, 1fr) auto`) so pencil never overlays text.

---

## Low Severity / Polish

### 10. `.node-card` shows `cursor: pointer` over selectable text

- **Where:** [canvas.css](../../css/panel/canvas.css#L213)
- **Symptom:** `cursor: pointer` applies across the whole card, including `#browser-rendered-body` (confirmed via `getComputedStyle`), `#network-last-frame`, stats lines, and `.fs-body`. Text _is_ selectable when paused, but cursor signals click-only.
- **Suggested fix (obvious):** Set `cursor: default` on `.node-card` (keep `cursor: pointer` on `.node-head` / interactive controls) and `cursor: text` on selectable content (`#browser-rendered-body`, `.last-frame`, `.fs-body`, `.route-item`, `.mini-table td`).

### 11. Multi-pointer drag handling lacks `pointerId` filtering

- **Where:** [viewport.js](../../js/panel/viewport.js#L190-L206)
- **Symptom:** `pointermove`, `pointerup`, and `pointercancel` ignore `e.pointerId`. A second pointer/finger interrupts or ends an active pan or causes jumps. (Code-verified; not touch-probed.)
- **Suggested fix (obvious):** Track `activePointerId` alongside `dragPoint`; ignore `pointerdown` if a drag is already active, and ignore `pointermove`/`pointerup`/`pointercancel` when `e.pointerId !== activePointerId`.

### 12. `.node-card` click selects component after drag-selecting text

- **Where:** [panel.js](../../js/panel/panel.js#L196-L201)
- **Symptom:** Dragging to highlight text inside a card also fires `click` and switches the bottom inspector to that component.
- **Suggested fix (obvious):**
  ```js
  const sel = window.getSelection();
  if (sel && !sel.isCollapsed && card.contains(sel.anchorNode)) return;
  ```
  Checking `card.contains(sel.anchorNode)` ensures a lingering selection in _another_ card does not block clicking a new card.

### 13. No `user-select: none` on `#orrery-viewport` / `.wire-column` chrome

- **Where:** [canvas.css](../../css/panel/canvas.css#L6-L16)
- **Symptom:** Computed `user-select: auto`. Single-drag Playwright probe over `#packet-req-left` produced no stray selection (thanks to `setPointerCapture`), but double-click/shift-click on chrome or wire labels can still select decorative labels.
- **Suggested fix (obvious):** Set `user-select: none` on `.orrery-viewport` and `.wire-column`, and explicitly restore `user-select: text` on `.node-card` (keeping `user-select: none` on buttons if desired).

### 14. Stage 5 default `boundY` undershoots worker/queue node centers

- **Where:** [layout.js](../../js/panel/layout.js#L248-L267)
- **Symptom:** At default `ringGap = 400`, `boundY = 540`, while `node-queue` and `node-worker` sit at `y = ±547` (plus card half-height).
- **Fix status:** **Further investigation needed.** Mechanical fix is computing `boundY` from `Math.max(gap + 140, maxAbsNodeY + 180)` (matching `layout-stage6.js`), _but_ [layout-stage6.test.js](../../test/panel/layout-stage6.test.js#L88-L93) explicitly pins Stage 5 bounds as `{ minX: -2980, maxX: 120, minY: -540, maxY: 540 }`. Confirm whether to update that pin as part of a Stage 5/6 bounds fix (see #1).

---

## Summary Table

| #   | Severity | Issue                                                     | Fix Clarity                                 | Status                                     |
| --- | -------- | --------------------------------------------------------- | ------------------------------------------- | ------------------------------------------ |
| 1   | High     | Stage 6 Fit/pan clipped (`WORLD_BOUNDS`, `MIN_ZOOM`)      | Needs investigation (design + test pin)     | Open — separate brief (PR #56 d2)          |
| 2   | High     | Ring 9 clips SVG `viewBox` at max `ringGap`               | Obvious (`±5200` / `10400`)                 | Closed — PR #56                            |
| 3   | High     | Wheel zoom ignores `deltaY` mag, `deltaY===0`, HUD        | Mostly obvious (tune sensitivity)           | Open                                       |
| 4   | High     | Every sim tick wipes text selection & rebuilds DOM        | Obvious (`setText`) + investigate list diff | Partial — leaf half PR #56; list half open |
| 5   | Medium   | `.camera-hud` overflows on narrow viewports               | Obvious (CSS wrap + max-width)              | Open                                       |
| 6   | Medium   | Shortcuts steal `Ctrl`/`Meta`; inverted arrow pan         | Obvious (modifier guard + sign flip)        | Open                                       |
| 7   | Medium   | No resize handling (`ResizeObserver`)                     | Obvious                                     | Open                                       |
| 8   | Medium   | `users-slider` resets manual zoom on Stage 5/6            | Needs investigation (`autoRefit` contract)  | Open                                       |
| 9   | Medium   | `.fs-edit` overlaps `.fs-body` transparently              | Obvious                                     | Closed — PR #56                            |
| 10  | Low      | `cursor: pointer` over selectable text                    | Obvious                                     | Open                                       |
| 11  | Low      | Missing `pointerId` filtering on drag                     | Obvious                                     | Open                                       |
| 12  | Low      | Card `click` fires after drag-selecting text              | Obvious                                     | Open                                       |
| 13  | Low      | No `user-select: none` on viewport/wire chrome            | Obvious                                     | Open                                       |
| 14  | Low      | Stage 5 `boundY` (`540`) < `node-queue`/`worker` (`±547`) | Needs investigation (pinned test)           | Open                                       |
