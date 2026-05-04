# Bezier — SVG Skeleton Analyzer

A single-page web app that takes an SVG file (drag & drop) and exposes its underlying bezier curve skeleton — anchor points, control handles, coordinate labels — with export to SVG, PNG and MP4.

## Stack

- **Nuxt 4** (minimal template) with **Vite 7** + **Vue 3** Composition API
- **No TypeScript** — plain JS in `<script setup>`
- **mp4-muxer** + **WebCodecs `VideoEncoder`** for MP4 export (native browser H.264, no ffmpeg)
- Dev server: `npm run dev -- --port 3001`

## File layout

Everything lives in **`app/app.vue`** — one Vue SFC: template, script, styles. Intentionally single-file because the app is small and self-contained.

```
bezier/
├── app/app.vue        ← THE app (template + script + styles)
├── nuxt.config.ts     ← stock minimal config
├── package.json       ← nuxt, vue, mp4-muxer
└── CLAUDE.md          ← this file
```

There is no `pages/` directory and no router — `app.vue` is the whole UI.

## App flow

1. **Drop zone** — accepts `.svg` files via drag/drop or file picker.
2. **Parse** — `parseSVGFile()` extracts the `viewBox` and every `<path d="...">`, then `parsePathD()` tokenizes the d-string into segments (M/L/H/V/C/S/Q/T/A/Z, abs + rel, smooth continuations).
3. **Render** — the original paths and the derived skeleton (squares + handle lines + labels) are drawn live as inline SVG.
4. **Export** — SVG, PNG, or MP4 at one of three ratios (16:9 / 1:1 / 3:4).

## Key state (refs)

| Ref | Purpose |
|---|---|
| `pathDs` | array of raw `d` strings from parsed paths |
| `segments` | flat list of parsed bezier segments across all paths |
| `viewBox` | the SVG viewBox **with 20% padding added** to prevent label clipping |
| `controlPoints` (computed) | all anchor + handle points, deduped |
| `handleLines` (computed) | line segments connecting anchors to their handles |
| `labeledPoints` (computed) | `controlPoints` filtered so labels never overlap (≥10× font size apart) |
| `lineColor` / `bgColor` | hex strings, also editable via text input next to swatch |
| `labelFont` + `fontFaceCSS` | font name + base64 `@font-face` block (embedded in exports) |
| `fontSizePt` | user-controlled font size (per-mille of viewBox `maxDim`) |
| `exportRatio` | `'16:9' | '1:1' | '3:4'` |
| `videoDuration` | seconds for MP4 export |
| `sceneMode` | `false` = static viewer, `true` = scene editor with timeline |
| `sceneDuration` / `currentTime` / `isPlaying` | timeline state (seconds) |
| `globalEasing` | name from `EASINGS` map; applied to all keyframe interpolations |
| `pathKeyframes` / `scaleKeyframes` / `positionKeyframes` | per-track keyframe arrays, sorted by `time` |
| `selectedTrack` / `selectedKfIdx` | drives the inspector panel |
| `liveSegments` (computed) | sampled segments at `currentTime` — drives the renderer |
| `liveScale` / `livePosition` / `sceneTransform` | applied as a wrapper `<g transform>` so the viewer mirrors the export |

Sizes are all derived from `maxDim = max(vbW, vbH)` so they scale with any SVG.

## Export details

- **SVG export** — `buildExportSVG()` clones the live SVG, adjusts the viewBox for letterboxing to the chosen ratio, prepends a background `<rect>` and (if a custom font is loaded) a `<defs><style>@font-face …</style></defs>`. Serialized via `XMLSerializer`.
- **PNG export** — same SVG, drawn to a canvas via an `Image`, then `canvas.toBlob('image/png')`.
- **MP4 export** — `generateVideo()` renders the animation frame-by-frame to a canvas, encodes each frame through the WebCodecs `VideoEncoder` (`avc1.4d0034`, H.264 High Profile, 12 Mbps), and muxes with `mp4-muxer` into a `Blob`. **Faster than real-time** — does NOT use `MediaRecorder`.

## Scene editor (timeline / keyframes)

When the **`◉ Scene`** toggle is on, the static viewer becomes a keyframe-driven scene editor. Three tracks:

| Track | Keyframe shape | What's interpolated |
|---|---|---|
| **Path** | `{ time, segments: [...] }` — full snapshot of all parsed segments | every coordinate of every segment, lerped per-index |
| **Scale** | `{ time, value: number }` | uniform scale around viewBox center |
| **Position** | `{ time, value: { x, y } }` | translate offset in viewBox units |

### Selection model

Single `selectedTrack` (`'path' \| 'scale' \| 'position'`) + `selectedKfIdx` (index inside that track's array). Click a track-name button or any keyframe diamond to select. The **Inspector** panel at the bottom of the timeline shows editable fields for the selected keyframe:

- `Time` — numeric, re-sorts the track on edit. Disabled for the path t=0 anchor.
- `Size` (scale track) — uniform multiplier (e.g. `1.85`).
- `Offset X` / `Offset Y` (position track).
- `↺ Reset to original` (path track, non-anchor only) — overwrites the snapshot with the parsed-on-load `segments`. Implements the user's "update path back to original value" flow.

### Path interpolation — how the labels evolve

Path keyframes store full `segments` arrays. **Topology is fixed by the parsed SVG** — every keyframe has the same number of segments in the same order, so `lerpSegments(a, b, t)` simply walks every numeric field of every segment and lerps. `controlPoints` (and therefore the coordinate labels) are computed from `liveSegments`, which is sampled from the keyframes at `currentTime`. That's why dragging a square at one keyframe makes the **numbers evolve in real time** when you scrub.

### Drag-to-edit

In scene mode the squares get a 3.2× larger hit-box and a `grab` cursor. `onPointMouseDown`:

1. Auto-creates a keyframe at the playhead if none exists there.
2. Captures the deduplicated point's `slots` (every `{segIdx, fx, fy}` tuple in `segments` that shares this coordinate).
3. On `mousemove` updates **every** slot in that keyframe's `segments`, so adjacent segments stay connected.

`screenToSvg()` uses `SVGElement.createSVGPoint` + inverse `getScreenCTM()` so coordinate conversion respects the live `sceneTransform` (scale + position) on the wrapper `<g>`.

### Numerical bindings — keep them reactive

Three patterns, picked deliberately:

**Read-only displays** (canvas coordinate labels, transport timecodes, ruler ticks, drag tooltip, etc.) bind via template interpolation reading a `ref` or `computed` directly: `{{ fmt(pt.x) }}`, `{{ fmtTime(currentTime) }}`. Never copy into a non-reactive local variable — the binding chain `keyframes → liveSegments → liveDeformedSegments → controlPoints → labeledPoints → <text>` must remain unbroken.

**Editable typed numeric fields with formatting** (Inspector Time / Size / Offset X / Offset Y) use the **draft + watcher + commit** pattern:
- A local `draftXxx` ref is bound via `v-model.number` so typing isn't disrupted by mid-input reformatting (`.toFixed(N)` etc.).
- A `watch([selectedKeyframe, …], …, { deep: true })` syncs drafts FROM the keyframe whenever the keyframe — *or any source the field reflects* — changes.
- `@change` (lazy) calls `commitDraftXxx()` to write back to the keyframe.

**The watcher must depend on every source the field reflects.** The Time field is the canonical case: it reflects either the committed `kf.time` OR the in-flight drag preview (`dragState.previewTimes` map). The watcher therefore depends on both; the body reads `kfDisplayTime(kf)` (which falls back from preview to committed). Without this, the Inspector Time field stays stuck on the pre-drag value while the timeline diamond, snap guide, and floating tooltip update live — a regression that's already happened once and is easy to reintroduce.

**Sliders** (Curve, etc.) bind `:value` + `@input` directly to a computed reading the keyframe — no draft needed because sliders don't have intermediate-typed states to clobber.

**In-flight transient state** (drag previews, snap guides, hover indicators) lives in `dragState` (or equivalent), never in keyframe data. The keyframes are mutated only on commit (pointerup). Anything that needs to display the in-flight value reads through a helper like `kfDisplayTime` that prefers preview over committed.

### Easing

Single global easing applied to every interpolation. `EASINGS` is a curated 8-function map: `linear`, `easeIn`, `easeOut`, `easeInOut`, `easeInOutCubic`, `easeOutBack`, `easeOutElastic`, `easeOutBounce` (Penner-style). Helper `_bounceOut` is reused for the bounce variant.

The picker is **not** a `<select>` — it's a button trigger in the transport bar that opens an inline popup (`.easing-pop`) with a 4×2 grid of `.easing-card`s. Each card has:

- A live SVG curve preview (path d-string precomputed via `easingCurvePath(fn)` and stored in `EASING_CURVES`)
- A 100×100 viewBox with a 6-line grid backdrop (overflow visible so Elastic / Bounce overshoot is shown)
- An `<animateMotion>`-driven dot that travels the curve on `:hover` (1.4s loop)
- An active state (purple bg + border) when it matches `globalEasing`

The trigger button shows the currently-selected curve as a tiny inline SVG. Closes via click-outside (`v-click-outside`), `Escape` (handled in `handleKeydown`), or selecting a card.

### Camera preset

`⌖ Preset` button fills `scaleKeyframes` + `positionKeyframes` with the legacy 2-focus camera move (left cluster → right cluster → pull back). Path keyframes are not touched. After clicking, the user can keep tweaking values or wipe with `⟲ Reset`.

### Reset

`⟲ Reset` keeps the t=0 path anchor (so the SVG never goes blank) and wipes everything else. Selected track resets to `path/0`.

## Keyboard shortcuts

Wired in `handleKeydown()`. **Gated by `isTypingTarget()`** — input/textarea/select/contentEditable are never hijacked. Most are scene-mode only; `Cmd+Z` and `S` work everywhere.

| Key | Action |
|---|---|
| `Space` | Play / pause (scene mode only) |
| `←` / `→` | Step playhead by 1 frame (1/30s) |
| `Shift + ←/→` | Step playhead by 1 second |
| `,` / `.` | Previous / next keyframe on the active track |
| `Home` / `End` | Jump to t=0 / t=duration |
| `K` | Add keyframe at playhead on active track |
| `Delete` / `Backspace` | Delete selected keyframe |
| `Esc` | Deselect (only deselects — never cancels a drag) |
| `S` | Toggle scene mode |
| `1` / `2` / `3` | Select Path / Scale / Position track |
| `Cmd/Ctrl + C` | Copy selected keyframe |
| `Cmd/Ctrl + V` | Paste at playhead (same-track only) |
| `Cmd/Ctrl + D` | Duplicate selected keyframe (+1 frame) |
| `Cmd/Ctrl + Z` | Undo |
| `Cmd/Ctrl + Shift + Z` | Redo |
| `Cmd/Ctrl + Y` | Redo (alt) |

## Undo / redo

A simple **state-snapshot stack**. `history` and `redo` arrays of `{ path, scale, position }` snapshots produced by `structuredClone`. Capped at `HIST_MAX = 100`. Style state (color, font, size) is **not** in scope — scene/keyframe state only.

`pushHistory()` is called at the **start** of every mutating function:

- `addPathKeyframe`, `addScaleKeyframe`, `addPositionKeyframe`
- `deleteSelectedKeyframe`, `resetScene`
- `updateSelectedKfTime`, `updatePathKeyframeFromCurrent`
- `applyCameraPreset`
- `pasteKeyframe`, `duplicateSelectedKeyframe`
- `onPointMouseDown` — pushes once at drag start; mousemove mutates without pushing.

Loading a new SVG **wipes both stacks** (`loadFile` → `parseSVGFile` resets history/redo/clipboard).

## Clipboard

A single in-memory `clipboard = { track, kf }` ref. **Cross-track paste is rejected** with an error toast (path → scale is meaningless). `Cmd+D` is essentially copy-then-paste at `currentTime + 1 frame`, with collision-avoidance (advances by additional frames if a keyframe already exists there).

## Toast feedback

`showToast(msg, type)` pushes onto the `toasts` array; auto-dismiss after 2.2s. `type ∈ {'info','success','error'}`. Used for: `Copied`, `Pasted at HH:MM:SS`, `Reset`, `Scene reset`, `Reset to original`, `Undo`/`Redo`, `SVG/PNG/Video exported`.

## UI structure

Toolbar groups (left → right): file actions · color · typography · scene toggle · export popup. Dividers are `.bar-divider`.

The **Export popup** (`.export-pop`) hosts ratio + SVG/PNG/duration/Video. Closed via the `v-click-outside` directive (defined inline in `<script setup>`).

When `sceneMode` is on:
- Stage gets a purple inset border (`.stage.editing`).
- A floating `Editing · MM:SS.ss` badge sits in the top-left of the viewer.
- The right side reveals an **Inspector sidebar** (`<aside class="inspector">`) when a keyframe is selected. Slides in from the right via the `slide-right` transition.
- The **timeline panel** below has a time ruler with major (every `n` seconds) and minor (every `n/4`) ticks computed by `rulerTicks`, then track rows with empty-state hints if no keyframes.

## MP4 animation sequence

The video uses a **camera that pans through 2 focus areas** before pulling back. There is intentionally **no stroke-dashoffset path-drawing animation** — the user explicitly rejected that.

| t | Phase |
|---|---|
| 0.00 – 0.32 | Hold on **Focus 1** (left cluster of control points). Squares, handles, labels fade in. |
| 0.32 – 0.48 | Pan from Focus 1 → Focus 2. Skeleton fades out before the move. |
| 0.48 – 0.72 | Hold on **Focus 2** (right cluster). Skeleton reveals again. |
| 0.72 – 0.88 | Camera pulls back to full SVG. |
| 0.88 – 1.00 | Full view — original SVG paths fade in as a subtle backdrop behind the complete skeleton. |

Focus areas are computed automatically by splitting `controlPoints` at the horizontal midpoint, then padding + adjusting to the output aspect ratio (`bboxOf` + `fitAspect`).

## Things that look wrong but aren't

- **`<style>` cannot live inside the Vue template** (Vue's compiler strips side-effect tags). The `@font-face` block is therefore injected programmatically via `createElementNS` only when **exporting**. The browser preview uses the `FontFace` API + `document.fonts.add()` instead.
- **`viewBox` is mutated on parse** — we add 20% padding so labels and squares near edges never clip. The original SVG dimensions are not preserved in viewer state; they're re-derived for exports if needed.
- **Labels are deduplicated, squares are not** — every control point gets a square, but a label only renders if no other label is within 10× the font size. Necessary for dense logotypes.
- **Coordinate labels show 2 significant figures**, not raw values (`fmt()`). e.g. `314 → 310`, `46 → 46`, `953 → 950`. User explicitly asked for this.

## Conventions

- No emojis in code, file content, or commit messages unless the user asks.
- Don't refactor `app.vue` into smaller files unless asked — the user prefers it monolithic.
- Don't introduce a build step beyond what Nuxt provides.
- The user works iteratively — make the smallest change that satisfies the request, then stop.
- When the user shares a screenshot of a bug, fix only what the screenshot shows.

## Common dev commands

```bash
npm run dev -- --port 3001    # dev server (HMR via Vite)
npm run build                 # production build
npm install <pkg>             # add a dep (already done: mp4-muxer)
```

If the dev server is already running and you need to relaunch:

```bash
pkill -f "nuxt dev" 2>/dev/null; sleep 1
npm run dev -- --port 3001 &
```
