<template>
  <div class="bezier-app">

    <DropZone v-if="!loaded" @file="loadFile" />

    <!-- ── VIEWER ── -->
    <div v-else class="viewer">

      <!-- Toolbar -->
      <nav class="bar">
        <button class="btn-back" @click="reset" title="New file">← New file</button>
        <span class="fname">{{ filename }}</span>

        <div class="bar-right">
          <!-- Color group -->
          <div class="bar-group">
            <div class="color-wrap">
              <span class="label-txt">Line</span>
              <span class="color-preview" :style="{ background: lineColor }" @click="colorInput.click()" />
              <input ref="colorInput" type="color" v-model="lineColor" class="sr-only" />
              <input class="hex-input" :value="lineColor" @input="onHexInput($event, 'line')" maxlength="7" spellcheck="false" />
            </div>

            <div class="color-wrap">
              <span class="label-txt">BG</span>
              <span class="color-preview" :style="{ background: bgColor }" @click="bgInput.click()" />
              <input ref="bgInput" type="color" v-model="bgColor" class="sr-only" />
              <input class="hex-input" :value="bgColor" @input="onHexInput($event, 'bg')" maxlength="7" spellcheck="false" />
            </div>
          </div>

          <span class="bar-divider"></span>

          <!-- Typography group -->
          <div class="bar-group">
            <div class="font-wrap">
              <span class="label-txt">Font</span>
              <span class="font-name">{{ labelFont }}</span>
              <button class="font-pick-btn" @click="fontInput.click()" title="Upload font file">
                {{ fontLoaded ? '✓' : '↑' }}
              </button>
              <input ref="fontInput" type="file" accept=".ttf,.otf,.woff,.woff2" class="sr-only" @change="onFontChange" />
            </div>

            <div class="size-wrap">
              <span class="label-txt">Size</span>
              <input v-model.number="fontSizePt" type="number" class="size-input" min="4" max="80" step="1" />
            </div>
          </div>

          <span class="bar-divider"></span>

          <!-- Scene group -->
          <button
            class="btn-ex scene-toggle"
            :class="{ primary: sceneMode }"
            @click="sceneMode = !sceneMode"
            title="Toggle scene editor (S)"
          >
            {{ sceneMode ? '◉ Scene' : '○ Scene' }}
          </button>

          <span class="bar-divider"></span>

          <!-- Export popup trigger -->
          <div class="export-pop-wrap" v-click-outside="() => exportOpen = false">
            <button class="btn-ex export-trigger" @click="exportOpen = !exportOpen" :class="{ primary: exportOpen }">
              ↓ Export
            </button>

            <transition name="pop">
              <div v-if="exportOpen" class="export-pop">
                <div class="pop-row">
                  <span class="pop-label">Ratio</span>
                  <select v-model="exportRatio" class="sel pop-sel">
                    <option>16:9</option>
                    <option>1:1</option>
                    <option>3:4</option>
                  </select>
                </div>

                <div class="pop-actions">
                  <button class="btn-ex" @click="onExport('svg')" title="Export SVG">↓ SVG</button>
                  <button class="btn-ex" @click="onExport('png')" title="Export PNG">↓ PNG</button>
                </div>

                <div class="pop-divider"></div>

                <button class="btn-ex video pop-video" @click="openExportModal">
                  ▶ Export scene…
                </button>
              </div>
            </transition>
          </div>
        </div>
      </nav>

      <!-- Stage + sidebar wrapper -->
      <div class="stage-wrap">
      <!-- Stage -->
      <div
        ref="stageEl"
        class="stage"
        :class="{ editing: sceneMode, 'with-inspector': sceneMode && selectedKeyframe }"
      >
        <transition name="fade">
          <div v-if="sceneMode" class="scene-badge">
            <span class="scene-dot"></span>
            <span>Editing · {{ fmtTime(currentTime) }}</span>
          </div>
        </transition>

        <!-- Scene frame: white box matching the export ratio, gray padding outside -->
        <div class="scene-frame" :style="frameStyle">
        <svg
          ref="vizSvg"
          class="viz"
          :viewBox="viewBox"
          xmlns="http://www.w3.org/2000/svg"
          shape-rendering="geometricPrecision"
          style="-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision;"
        >
          <g :transform="sceneTransform">
          <!-- Original paths (live in scene mode) -->
          <path
            v-for="(d, i) in livePathDs"
            :key="`orig-${i}`"
            :d="d"
            fill="none"
            stroke="#c8c8c8"
            :stroke-width="strokeW"
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          <!-- Handle lines (anchor → control point) -->
          <line
            v-for="(l, i) in handleLines"
            :key="`hl-${i}`"
            :x1="l.ax" :y1="l.ay"
            :x2="l.bx" :y2="l.by"
            :stroke="lineColor"
            stroke-opacity="0.4"
            :stroke-width="strokeW"
          />

          <!-- Control point squares (visual — identical in both modes) -->
          <rect
            v-for="(pt, i) in controlPoints"
            :key="`sq-${i}`"
            :x="pt.x - ps / 2"
            :y="pt.y - ps / 2"
            :width="ps"
            :height="ps"
            :fill="lineColor"
            :opacity="selectedShapeGroup !== null && pt.groupIdx !== selectedShapeGroup ? 0.18 : 1"
            pointer-events="none"
          />

          <!-- Invisible hit-targets for editing (scene mode only) -->
          <g v-if="sceneMode">
            <rect
              v-for="(pt, i) in controlPoints"
              :key="`hit-${i}`"
              :x="pt.x - ps * 1.6"
              :y="pt.y - ps * 1.6"
              :width="ps * 3.2"
              :height="ps * 3.2"
              fill="transparent"
              class="editable"
              @mousedown="onPointMouseDown($event, pt)"
            />
          </g>

          <!-- Labels (spatially filtered — one per cluster) -->
          <text
            v-for="(pt, i) in labeledPoints"
            :key="`lbl-${i}`"
            :x="pt.x + labelGap"
            :y="pt.y - labelGap"
            :font-size="fs"
            :font-family="labelFont"
            :fill="lineColor"
            text-rendering="geometricPrecision"
            paint-order="stroke"
          >{{ fmt(pt.x) }} : {{ fmt(pt.y) }}</text>
          </g>
        </svg>
        </div><!-- /.scene-frame -->
      </div><!-- /.stage -->

        <!-- Inspector sidebar -->
        <transition name="slide-right">
          <aside v-if="sceneMode && selectedKeyframe" class="inspector">
            <header class="insp-header">
              <span class="insp-track" :class="`t-${selectedTrack}`">{{ selectedTrack }} keyframe</span>
              <div class="insp-actions">
                <button class="insp-icon" @click="copySelectedKeyframe" title="Copy keyframe (⌘C)">⎘</button>
                <button class="insp-icon" @click="duplicateSelectedKeyframe" title="Duplicate keyframe (⌘D)">+</button>
                <button class="insp-close" @click="selectedKfIdx = -1" title="Deselect (Esc)">×</button>
              </div>
            </header>

            <div class="insp-body">
              <!-- Time -->
              <label class="insp-field">
                <span class="insp-label">Time</span>
                <div class="insp-input-row">
                  <input
                    type="number"
                    class="insp-input"
                    v-model.number="draftTime"
                    :min="0"
                    :max="sceneDuration"
                    step="0.05"
                    @change="commitDraftTime"
                    @keyup.enter="$event.target.blur()"
                  />
                  <span class="label-txt">s</span>
                </div>
              </label>

              <!-- Scale -->
              <label v-if="selectedTrack === 'scale'" class="insp-field">
                <span class="insp-label">Size</span>
                <div class="insp-input-row">
                  <input
                    type="number"
                    class="insp-input"
                    v-model.number="draftScale"
                    step="0.05"
                    min="0.05"
                    @change="commitDraftScale"
                    @keyup.enter="$event.target.blur()"
                  />
                  <span class="label-txt">×</span>
                </div>
              </label>

              <!-- Position -->
              <template v-else-if="selectedTrack === 'position'">
                <label class="insp-field">
                  <span class="insp-label">Offset X</span>
                  <div class="insp-input-row">
                    <input
                      type="number"
                      class="insp-input"
                      v-model.number="draftPosX"
                      step="1"
                      @change="commitDraftPos"
                      @keyup.enter="$event.target.blur()"
                    />
                  </div>
                </label>
                <label class="insp-field">
                  <span class="insp-label">Offset Y</span>
                  <div class="insp-input-row">
                    <input
                      type="number"
                      class="insp-input"
                      v-model.number="draftPosY"
                      step="1"
                      @change="commitDraftPos"
                      @keyup.enter="$event.target.blur()"
                    />
                  </div>
                </label>
              </template>

              <div v-else-if="selectedTrack === 'path'" class="insp-field">
                <span class="insp-label">Snapshot</span>
                <span class="insp-hint">{{ selectedKeyframe.segments.length }} segments stored</span>
              </div>

              <!-- Shape morphing — per-group, only past t=0 (anchor stays original) -->
              <div v-if="selectedTrack === 'path' && selectedKeyframe && shapeGroups.length" class="insp-field">
                <span class="insp-label">Group</span>
                <div class="group-strip">
                  <button class="group-chip"
                          :class="{ active: selectedShapeGroup === null }"
                          @click="selectedShapeGroup = null">
                    All
                  </button>
                  <button v-for="(g, i) in shapeGroups"
                          :key="`gc-${i}`"
                          class="group-chip"
                          :class="{ active: selectedShapeGroup === i }"
                          @click="selectedShapeGroup = i">
                    {{ i + 1 }}
                  </button>
                </div>
              </div>

              <div v-if="selectedTrack === 'path' && selectedKeyframe && shapeGroups.length" class="insp-field">
                <span class="insp-label">Morph {{ selectedShapeGroup === null ? 'all groups' : `group ${selectedShapeGroup + 1}` }}</span>
                <div class="shape-grid">
                  <button class="shape-btn"
                          :class="{ active: shapeForCurrentGroup === 'original' }"
                          @click="applyShapeToGroup(selectedShapeGroup, 'original')">
                    <span class="shape-glyph">↺</span>
                    <span>Initiale</span>
                  </button>
                  <button class="shape-btn"
                          :class="{ active: shapeForCurrentGroup === 'square' }"
                          @click="applyShapeToGroup(selectedShapeGroup, 'square')">
                    <span class="shape-glyph">■</span>
                    <span>Carré</span>
                  </button>
                  <button class="shape-btn"
                          :class="{ active: shapeForCurrentGroup === 'circle' }"
                          @click="applyShapeToGroup(selectedShapeGroup, 'circle')">
                    <span class="shape-glyph">●</span>
                    <span>Rond</span>
                  </button>
                  <button class="shape-btn"
                          :class="{ active: shapeForCurrentGroup === 'rectangle' }"
                          @click="applyShapeToGroup(selectedShapeGroup, 'rectangle')">
                    <span class="shape-glyph">▬</span>
                    <span>Rectangle</span>
                  </button>
                </div>
              </div>

              <!-- Curve slider — perpendicular bulge of bezier control points -->
              <div v-if="selectedTrack === 'path' && selectedKeyframe && shapeGroups.length" class="insp-field">
                <div class="curve-header">
                  <span class="insp-label">Curve · {{ selectedShapeGroup === null ? 'all' : `group ${selectedShapeGroup + 1}` }}</span>
                  <button class="curve-reset" @click="resetTracerForGroup(selectedShapeGroup)" title="Reset to 0">↺</button>
                </div>
                <div class="curve-row">
                  <input
                    type="range"
                    class="curve-slider"
                    min="0" max="1" step="0.05"
                    :value="tracerForCurrentGroup"
                    @input="setTracerForGroup(selectedShapeGroup, $event.target.value)"
                  />
                  <input
                    type="number"
                    class="insp-input curve-num"
                    min="0" max="1" step="0.05"
                    :value="tracerForCurrentGroup.toFixed(2)"
                    @change="setTracerForGroup(selectedShapeGroup, $event.target.value)"
                    @keyup.enter="$event.target.blur()"
                  />
                </div>
              </div>
            </div>
          </aside>
        </transition>
      </div>

      <!-- ── Timeline / Scene Editor ── -->
      <transition name="slide-up">
        <div v-if="sceneMode" class="timeline">
          <!-- Transport bar -->
          <div class="tl-transport">
            <button class="tl-btn" @click="togglePlay" :title="isPlaying ? 'Pause' : 'Play'">
              {{ isPlaying ? '❚❚' : '▶' }}
            </button>
            <span class="tl-time">{{ fmtTime(currentTime) }} / {{ fmtTime(sceneDuration) }}</span>

            <div class="tl-spacer" />

            <div class="tl-label">
              <span>Easing</span>
              <EasingTrigger
                :model-value="globalEasing"
                :open="easingPickerOpen"
                @toggle="easingPickerOpen = !easingPickerOpen"
              />
            </div>

            <EasingPopup
              :open="easingPickerOpen"
              :model-value="globalEasing"
              @close="easingPickerOpen = false"
              @update:model-value="(v) => { globalEasing = v; showToast(`Easing → ${v}`) }"
            />

            <label class="tl-label">
              <span>Duration</span>
              <input v-model.number="sceneDuration" type="number" class="size-input" min="1" max="120" step="1" />
              <span class="label-txt">s</span>
            </label>

            <button class="tl-btn ghost" @click="resetScene" title="Delete all keyframes (keeps the original t=0 anchor)">
              ⟲ Reset
            </button>
            <button class="tl-btn ghost" @click="applyCameraPreset" title="Fill scale + position with the 2-focus camera move">
              ⌖ Preset
            </button>

            <button class="tl-btn primary" @click="addKeyframeForActiveTrack"
                    :title="`Snapshot ${selectedTrack} at the playhead`">
              + Keyframe
            </button>
            <button class="tl-btn danger" @click="deleteSelectedKeyframe"
                    title="Delete selected keyframe (Delete)">
              − Keyframe
            </button>
          </div>

          <!-- Time ruler -->
          <div class="tl-ruler" @click="onTrackClick($event, null)">
            <div class="tl-playhead" :style="{ left: playheadPct + '%' }" />
            <div
              v-for="tick in rulerTicks"
              :key="`tick-${tick.t}`"
              class="tl-tick"
              :class="{ major: tick.major }"
              :style="{ left: (tick.t / sceneDuration) * 100 + '%' }"
            >
              <span v-if="tick.major" class="tl-tick-label">{{ tick.t }}s</span>
            </div>
          </div>

          <!-- Tracks -->
          <div class="tl-tracks">
            <div class="tl-track" :class="{ active: selectedTrack === 'path' }">
              <button class="tl-track-name" @click="selectedTrack = 'path'">Path</button>
              <div ref="rowPathEl" class="tl-row" @click="onTrackClick($event, 'path')">
                <div class="tl-playhead" :style="{ left: playheadPct + '%' }" />
                <div
                  v-for="(kf, i) in pathKeyframes"
                  :key="`pk-${i}`"
                  class="tl-kf"
                  :class="{ selected: isKfSelected(kf), dragging: dragState.active && dragState.previewTimes.has(kf), primary: kf === dragState.primaryKf }"
                  :style="{ left: (kfDisplayTime(kf) / sceneDuration) * 100 + '%' }"
                  @pointerdown.stop="onKfPointerDown($event, kf)"
                  :title="`t = ${kf.time.toFixed(2)}s`"
                />
                <div v-if="dragState.active && dragState.snapInfo" class="snap-guide"
                     :style="{ left: (dragState.snapInfo.time / sceneDuration) * 100 + '%' }" />
                <span v-if="!pathKeyframes.length" class="tl-empty">Press K or click + to add a keyframe</span>
              </div>
              <button class="tl-track-add" @click="addPathKeyframe" title="Add keyframe at playhead">+</button>
            </div>

            <div class="tl-track" :class="{ active: selectedTrack === 'scale' }">
              <button class="tl-track-name" @click="selectedTrack = 'scale'">Scale</button>
              <div ref="rowScaleEl" class="tl-row" @click="onTrackClick($event, 'scale')">
                <div class="tl-playhead" :style="{ left: playheadPct + '%' }" />
                <div
                  v-for="(kf, i) in scaleKeyframes"
                  :key="`sk-${i}`"
                  class="tl-kf scale"
                  :class="{ selected: isKfSelected(kf), dragging: dragState.active && dragState.previewTimes.has(kf), primary: kf === dragState.primaryKf }"
                  :style="{ left: (kfDisplayTime(kf) / sceneDuration) * 100 + '%' }"
                  @pointerdown.stop="onKfPointerDown($event, kf)"
                  :title="`t=${kf.time.toFixed(2)}s, value=${kf.value.toFixed(2)}`"
                />
                <div v-if="dragState.active && dragState.snapInfo" class="snap-guide"
                     :style="{ left: (dragState.snapInfo.time / sceneDuration) * 100 + '%' }" />
                <span v-if="!scaleKeyframes.length" class="tl-empty">Press K or click + to add a keyframe</span>
              </div>
              <button class="tl-track-add" @click="addScaleKeyframe" title="Add keyframe at playhead">+</button>
            </div>

            <div class="tl-track" :class="{ active: selectedTrack === 'position' }">
              <button class="tl-track-name" @click="selectedTrack = 'position'">Position</button>
              <div ref="rowPositionEl" class="tl-row" @click="onTrackClick($event, 'position')">
                <div class="tl-playhead" :style="{ left: playheadPct + '%' }" />
                <div
                  v-for="(kf, i) in positionKeyframes"
                  :key="`pk2-${i}`"
                  class="tl-kf position"
                  :class="{ selected: isKfSelected(kf), dragging: dragState.active && dragState.previewTimes.has(kf), primary: kf === dragState.primaryKf }"
                  :style="{ left: (kfDisplayTime(kf) / sceneDuration) * 100 + '%' }"
                  @pointerdown.stop="onKfPointerDown($event, kf)"
                  :title="`t=${kf.time.toFixed(2)}s`"
                />
                <div v-if="dragState.active && dragState.snapInfo" class="snap-guide"
                     :style="{ left: (dragState.snapInfo.time / sceneDuration) * 100 + '%' }" />
                <span v-if="!positionKeyframes.length" class="tl-empty">Press K or click + to add a keyframe</span>
              </div>
              <button class="tl-track-add" @click="addPositionKeyframe" title="Add keyframe at playhead">+</button>
            </div>
          </div>

          <!-- Drag tooltip — anchored to the primary kf -->
          <div v-if="dragState.active && dragState.primaryKf"
               class="drag-tooltip"
               :style="{ left: ((kfDisplayTime(dragState.primaryKf) / sceneDuration) * 100) + '%' }">
            {{ fmtTime(kfDisplayTime(dragState.primaryKf)) }}
          </div>

          <p class="tl-hint" v-if="sceneMode">
            <template v-if="hasKeyframeAtPlayhead">
              <strong>Editing keyframe at {{ fmtTime(currentTime) }}</strong> — drag any square to morph the path.
            </template>
            <template v-else>
              Drag any square to <strong>create</strong> a keyframe at {{ fmtTime(currentTime) }} and edit it.
            </template>
          </p>
        </div>
      </transition>

      <ToastStack />
      <RecordingOverlay :visible="isRecording" :progress="recordProgress" />
      <ExportSceneModal :scene-duration="sceneDuration" @export="runExport" />

    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
// (Mp4 muxing now lives in `useVideoExporter` — keep app.vue free of encoder imports.)

// Pure utilities — see app/utils/
import { deepClone }                               from '@/utils/deepClone.js'
import { FRAME_GRID, fmtTime }                     from '@/utils/time.js'
import { fmtSig, clamp }                           from '@/utils/numbers.js'
import { EASINGS, EASING_NAMES }                   from '@/utils/easing.js'
import { EASING_CURVES, easingCurvePath }          from '@/utils/easingCurve.js'
import { parsePathD, segmentsToPathDs, computeShapeGroups } from '@/utils/svgPath.js'
import { reshapeSegmentRange }                     from '@/utils/shapes.js'
import { lerpSegments, sampleSegments, sampleScalar, sampleTracers } from '@/utils/interp.js'
import { applyTracerVariation }                    from '@/utils/tracer.js'

// ── State ─────────────────────────────────────────────────
const colorInput = ref(null)
const vizSvg     = ref(null)
const loaded     = ref(false)
const filename   = ref('')
const pathDs     = ref([])
const segments   = ref([])
const viewBox    = ref('0 0 100 100')
const exportRatio = ref('16:9')
const bgInput        = ref(null)
const isRecording    = ref(false)
const recordProgress = ref(0)
const fontInput   = ref(null)
const exportOpen  = ref(false)

// ── Stores ────────────────────────────────────────────────
// UI store — `showToast` is exposed for callsites in this file; `<ToastStack>`
// reads `toasts` directly from the store, no prop drilling needed.
const ui = useUiStore()
const showToast = ui.showToast

// Style store — colors, font, font size (size computeds live below alongside maxDim)
const style = useStyleStore()
const { lineColor, bgColor, labelFont, fontSizePt, fontLoaded, fontFaceCSS } = storeToRefs(style)

// Export store + composable — options live in the modal, encoding here.
const exp = useExportStore()
const { encodeMp4, downloadBlob } = useVideoExporter()

// Font upload composable — writes back into the style store
const { onFontChange } = useFontLoader(style)

// Routed export — closes popup + toast
function onExport(kind) {
  exportOpen.value = false
  if (kind === 'svg') {
    exportSVG()
    showToast('SVG exported', 'success')
  } else if (kind === 'png') {
    exportPNG()
    showToast('PNG exported', 'success')
  }
}

// Open the export-scene modal. Seeds time-range defaults from current scene.
function openExportModal() {
  exportOpen.value = false
  exp.open(sceneDuration.value)
}

// ── Scene / timeline state ───────────────────────────────
const sceneMode      = ref(false)        // false = static viewer, true = scene editor
const sceneDuration  = ref(10)           // seconds
const currentTime    = ref(0)            // playhead, seconds
const isPlaying      = ref(false)
const globalEasing   = ref('easeInOut')  // applied to ALL interpolations

// Path track — array of keyframes; each is { time, segments: [...] }
const pathKeyframes  = ref([])

// Scale + position tracks
const scaleKeyframes    = ref([])        // [{ time, value:number }]
const positionKeyframes = ref([])        // [{ time, value:{x,y} }]

// Selection (which keyframe on which track is currently active in the inspector)
const selectedTrack  = ref('path')       // primary track (drives the inspector)
const selectedKfIdx  = ref(0)            // primary index inside that track's array

// ── Multi-selection ──────────────────────────────────────
// Set of keyframe-object references. Object identity survives array sorts
// and splices, so we don't need stable IDs. Cleared on undo/redo and on new
// SVG load (since the object refs are recreated by deepClone).
const selectedKfs = ref(new Set())

function trackOfKf(kf) {
  if (pathKeyframes.value.includes(kf))     return 'path'
  if (scaleKeyframes.value.includes(kf))    return 'scale'
  if (positionKeyframes.value.includes(kf)) return 'position'
  return null
}

function selectKf(kf, mode = 'replace') {
  // mode: 'replace' (single click), 'toggle' (shift/cmd click)
  const track = trackOfKf(kf)
  if (!track) return
  if (mode === 'toggle') {
    if (selectedKfs.value.has(kf)) {
      selectedKfs.value.delete(kf)
      // Promote any remaining selection to primary; else clear primary
      const next = selectedKfs.value.values().next().value
      if (next) {
        const t = trackOfKf(next)
        const idx = trackArr(t).value.indexOf(next)
        selectedTrack.value = t
        selectedKfIdx.value = idx
      } else {
        selectedKfIdx.value = -1
      }
    } else {
      selectedKfs.value.add(kf)
      selectedTrack.value = track
      selectedKfIdx.value = trackArr(track).value.indexOf(kf)
    }
  } else {
    selectedKfs.value = new Set([kf])
    selectedTrack.value = track
    selectedKfIdx.value = trackArr(track).value.indexOf(kf)
  }
  // Trigger reactivity
  selectedKfs.value = new Set(selectedKfs.value)
}

function clearSelection() {
  selectedKfs.value = new Set()
  selectedKfIdx.value = -1
}

// Test from template — keeps `:class="{ selected: ... }"` simple
function isKfSelected(kf) { return selectedKfs.value.has(kf) }

// ── Timeline pixel ↔ time helpers ────────────────────────
// One ref per track row + a getter so other code can look up by track name.
const rowPathEl     = ref(null)
const rowScaleEl    = ref(null)
const rowPositionEl = ref(null)

function rowElForTrack(track) {
  if (track === 'scale')    return rowScaleEl.value
  if (track === 'position') return rowPositionEl.value
  return rowPathEl.value
}

function pxToTime(clientX, refEl = rowPathEl.value) {
  if (!refEl) return 0
  const rect = refEl.getBoundingClientRect()
  if (rect.width <= 0) return 0
  return Math.max(0, Math.min(sceneDuration.value,
    ((clientX - rect.left) / rect.width) * sceneDuration.value))
}

function timeToPx(time, refEl = rowPathEl.value) {
  if (!refEl) return 0
  const rect = refEl.getBoundingClientRect()
  if (rect.width <= 0) return 0
  return (time / sceneDuration.value) * rect.width
}

// ── Drag composable ──────────────────────────────────────
// One drag at a time. dragState.previewTimes maps kf → live preview time so
// the rendered diamond positions update without committing to the source
// arrays. On commit, kf.time is written and the affected arrays are sorted.
const DRAG_THRESHOLD = 4  // px — separates click from drag
const SNAP_RADIUS_PX = 7

const dragState = ref({
  active:  false,           // true after threshold passed
  pending: false,           // pointerdown received, awaiting threshold or release
  pointerId: null,
  primaryKf: null,          // the kf under the cursor at pointerdown
  members:  [],             // [{ kf, dt }] — kf in selection at drag start, with offset to primary
  startX: 0, startY: 0,
  origPrimaryTime: 0,
  previewTimes: new Map(),  // kf → liveTime during drag
  snapInfo: null,           // { time, kind } when snapping; null otherwise
  altDown: false,
})

function findSnapTime(t, excluded) {
  if (dragState.value.altDown) return null

  const refEl = rowPathEl.value
  if (!refEl) return null
  const tForPx = SNAP_RADIUS_PX / refEl.getBoundingClientRect().width * sceneDuration.value

  let best = null
  const consider = (cand, kind) => {
    const d = Math.abs(cand - t)
    if (d <= tForPx && (!best || d < best.dist)) {
      best = { time: cand, kind, dist: d }
    }
  }

  // 1. Frame grid
  consider(Math.round(t / FRAME_GRID) * FRAME_GRID, 'grid')
  // 2. Boundaries
  consider(0, 'start')
  consider(sceneDuration.value, 'end')
  // 3. Playhead
  consider(currentTime.value, 'playhead')
  // 4. Other (unselected) keyframes across all tracks
  const all = [...pathKeyframes.value, ...scaleKeyframes.value, ...positionKeyframes.value]
  for (const k of all) {
    if (excluded.has(k)) continue
    consider(k.time, 'kf')
  }

  return best
}

function startKfDrag(e, kf) {
  const track = trackOfKf(kf)
  if (!track) return

  // Selection rules at drag start:
  //   - Shift/Cmd held → ADD this kf to current selection
  //   - Otherwise: if this kf wasn't already selected, replace selection with it
  //   - This kf always becomes the primary
  const additive = e.shiftKey || e.metaKey || e.ctrlKey
  if (additive) {
    selectedKfs.value.add(kf)
  } else if (!selectedKfs.value.has(kf)) {
    selectedKfs.value = new Set([kf])
  }
  selectedKfs.value   = new Set(selectedKfs.value)
  selectedTrack.value = track
  selectedKfIdx.value = trackArr(track).value.indexOf(kf)

  // Members: every selected kf, EXCEPT the locked t=0 path anchor (it stays put)
  const members = []
  for (const m of selectedKfs.value) {
    if (trackOfKf(m) === 'path' && pathKeyframes.value.indexOf(m) === 0) continue
    members.push({ kf: m, dt: m.time - kf.time })
  }

  dragState.value = {
    active: false,
    pending: true,
    pointerId: e.pointerId,
    primaryKf: kf,
    members,
    startX: e.clientX,
    startY: e.clientY,
    origPrimaryTime: kf.time,
    previewTimes: new Map(),
    snapInfo: null,
    altDown: e.altKey,
  }

  // Capture pointer so we keep getting moves even outside the diamond
  e.target.setPointerCapture(e.pointerId)

  window.addEventListener('pointermove', onKfDragMove)
  window.addEventListener('pointerup',   onKfDragEnd)
  window.addEventListener('pointercancel', onKfDragCancel)
  window.addEventListener('keydown', onDragKey)
  window.addEventListener('keyup',   onDragKey)
}

function onDragKey(e) {
  if (!dragState.value.pending && !dragState.value.active) return
  dragState.value.altDown = e.altKey
}

function onKfDragMove(e) {
  const s = dragState.value
  if (!s.pending && !s.active) return

  const dx = e.clientX - s.startX
  const dy = e.clientY - s.startY

  // Threshold check
  if (s.pending) {
    if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    pushHistory()
    s.pending = false
    s.active = true
    document.body.style.cursor = 'grabbing'
  }

  s.altDown = e.altKey

  // Compute desired primary time (using whichever row has a known width)
  const refEl = rowElForTrack(trackOfKf(s.primaryKf)) || rowPathEl.value
  const dt    = pxToTime(e.clientX, refEl) - pxToTime(s.startX, refEl)
  let newPrim = s.origPrimaryTime + dt

  // Group bounds clamp — find left/right extent over members
  let groupMin = newPrim, groupMax = newPrim
  for (const m of s.members) {
    const t = newPrim + m.dt
    if (t < groupMin) groupMin = t
    if (t > groupMax) groupMax = t
  }
  if (groupMin < 0)                       newPrim -= groupMin
  if (groupMax > sceneDuration.value)     newPrim -= (groupMax - sceneDuration.value)

  // Snapping (snap targets are on the primary's time)
  const excluded = new Set(s.members.map(m => m.kf))
  const snap = findSnapTime(newPrim, excluded)
  if (snap) newPrim = snap.time
  s.snapInfo = snap

  // Re-clamp after snap (snap can push outside)
  let postMin = newPrim, postMax = newPrim
  for (const m of s.members) {
    const t = newPrim + m.dt
    if (t < postMin) postMin = t
    if (t > postMax) postMax = t
  }
  if (postMin < 0)                       newPrim -= postMin
  if (postMax > sceneDuration.value)     newPrim -= (postMax - sceneDuration.value)

  // Write preview times
  const next = new Map()
  for (const m of s.members) next.set(m.kf, newPrim + m.dt)
  s.previewTimes = next
  // Force reactivity (Maps don't deep-track)
  dragState.value = { ...s }
}

function onKfDragEnd(_e) {
  const s = dragState.value
  cleanupKfDrag()

  if (s.active) {
    // Commit preview times to the actual keyframes, then re-sort each affected track
    const dirtyTracks = new Set()
    for (const [kf, t] of s.previewTimes) {
      kf.time = Math.max(0, Math.min(sceneDuration.value, t))
      const track = trackOfKf(kf)
      if (track) dirtyTracks.add(track)
    }
    for (const track of dirtyTracks) trackArr(track).value.sort((a, b) => a.time - b.time)

    // Re-resolve primary index after sort
    if (s.primaryKf) {
      const t = trackOfKf(s.primaryKf)
      const idx = t ? trackArr(t).value.indexOf(s.primaryKf) : -1
      selectedTrack.value = t || selectedTrack.value
      selectedKfIdx.value = idx
    }

    // Trigger reactivity on impacted track arrays
    pathKeyframes.value     = [...pathKeyframes.value]
    scaleKeyframes.value    = [...scaleKeyframes.value]
    positionKeyframes.value = [...positionKeyframes.value]
  }
}

function onKfDragCancel() {
  const s = dragState.value
  if (s.active) {
    // Pop the history snapshot we pushed on drag start
    history.value.pop()
  }
  cleanupKfDrag()
}

function cleanupKfDrag() {
  document.body.style.cursor = ''
  window.removeEventListener('pointermove', onKfDragMove)
  window.removeEventListener('pointerup',   onKfDragEnd)
  window.removeEventListener('pointercancel', onKfDragCancel)
  window.removeEventListener('keydown', onDragKey)
  window.removeEventListener('keyup',   onDragKey)
  dragState.value = {
    active: false, pending: false, pointerId: null,
    primaryKf: null, members: [], startX: 0, startY: 0,
    origPrimaryTime: 0, previewTimes: new Map(),
    snapInfo: null, altDown: false,
  }
}

// Returns the live (preview) or actual time for a kf — used by template :style
function kfDisplayTime(kf) {
  const pv = dragState.value.previewTimes
  if (pv && pv.has(kf)) return pv.get(kf)
  return kf.time
}

// pointerdown on a keyframe diamond: starts a pending drag. If the user
// releases before crossing the threshold, it's treated as a click and the
// selection is updated (with shift/cmd modifiers).
function onKfPointerDown(e, kf) {
  e.preventDefault()

  // For click-without-drag: pre-record what selection mode would apply
  // We start the drag pending state; the drag end branch handles "click only"
  startKfDrag(e, kf)

  // Add a fallback in case it's a pure click (no movement) — selection is
  // already applied inside startKfDrag, so we just need to also commit
  // the playhead to the kf time on a clean click. We do that on dragend
  // when active===false (didn't pass threshold).
  const onCleanClick = (_evUp) => {
    window.removeEventListener('pointerup', onCleanClick)
    if (!dragState.value.active) {
      // It was a click. Move playhead + ensure inspector is in sync.
      currentTime.value = kf.time
    }
  }
  window.addEventListener('pointerup', onCleanClick, { once: true })
}

// ── Shape groups (subpaths) ─────────────────────────────
// Each "shape" is a subpath — every M command starts a new one. The flat
// `segments` array stays as-is; this just tracks index ranges so each
// group can be reshaped independently while keeping the lerp engine intact.
const shapeGroups       = ref([])         // [{ name, from, to }]
const selectedShapeGroup = ref(null)      // null = "All", number = group index


// Drag state for editing points
const dragging  = ref(null)              // { pointKey, startX, startY }

// Undo/redo — snapshots of (path/scale/position) keyframes only
const history = ref([])
const redo    = ref([])
const HIST_MAX = 100

function snapshotScene() {
  return {
    path:     deepClone(pathKeyframes.value),
    scale:    deepClone(scaleKeyframes.value),
    position: deepClone(positionKeyframes.value),
  }
}
function restoreScene(snap) {
  pathKeyframes.value     = deepClone(snap.path)
  scaleKeyframes.value    = deepClone(snap.scale)
  positionKeyframes.value = deepClone(snap.position)
  selectedKfIdx.value     = -1
  // Selection holds object refs that are no longer valid after deepClone
  selectedKfs.value       = new Set()
}
function pushHistory() {
  history.value.push(snapshotScene())
  if (history.value.length > HIST_MAX) history.value.shift()
  redo.value = []
}
function undo() {
  if (history.value.length === 0) return
  redo.value.push(snapshotScene())
  restoreScene(history.value.pop())
  showToast('Undo')
}
function redoAction() {
  if (redo.value.length === 0) return
  history.value.push(snapshotScene())
  restoreScene(redo.value.pop())
  showToast('Redo')
}

// Clipboard for copy/paste
const clipboard = ref(null)              // { track, kf }

// ── Easing collection (global) ────────────────────────────
// Bounce-out helper — used by easeOutBounce and the InOut variant
const easingPickerOpen = ref(false)

// ── Computed sizes relative to viewBox ───────────────────
const vbDims = computed(() => {
  const parts = viewBox.value.split(' ').map(Number)
  return { w: parts[2], h: parts[3] }
})
const maxDim   = computed(() => Math.max(vbDims.value.w, vbDims.value.h))
const ps       = computed(() => maxDim.value * 0.005)
const fs       = computed(() => maxDim.value * (fontSizePt.value / 1000))
const labelGap = computed(() => fs.value * 2.2)
const strokeW  = computed(() => maxDim.value * 0.001)

// Active easing function (looked up from the imported EASINGS map by name)
const easingFn = computed(() => EASINGS[globalEasing.value] || EASINGS.linear)

// Live segments — interpolated when in scene mode, raw otherwise
const liveSegments = computed(() => {
  if (sceneMode.value && pathKeyframes.value.length > 0) {
    return sampleSegments(currentTime.value, pathKeyframes.value, easingFn.value) || segments.value
  }
  return segments.value
})

// Live tracers — per-group "Curve" values lerped between path keyframes.
// In static mode (or when no keyframes exist) we use zeros (identity).
const liveTracers = computed(() => {
  const N = shapeGroups.value.length
  if (!sceneMode.value || pathKeyframes.value.length === 0 || N === 0) {
    return new Array(N).fill(0)
  }
  return sampleTracers(currentTime.value, pathKeyframes.value, N, easingFn.value)
})

// Tracer-deformed live segments — bezier curves are bulged perpendicular to
// their chord by the per-group tracer values. This is the array consumed by
// every downstream renderer (squares, handle lines, path d-strings).
const liveDeformedSegments = computed(() =>
  applyTracerVariation(liveSegments.value, liveTracers.value, shapeGroups.value)
)

// Live scale / position (used during export when preset is active)
const liveScale = computed(() =>
  sceneMode.value ? sampleScalar(currentTime.value, scaleKeyframes.value,    1,           easingFn.value) : 1
)
const livePosition = computed(() =>
  sceneMode.value ? sampleScalar(currentTime.value, positionKeyframes.value, {x:0,y:0},   easingFn.value) : {x:0,y:0}
)

// ── Scene frame sizing ────────────────────────────────────
// Scene frame fits inside the stage while preserving the export aspect ratio.
// Pure CSS can't do "fit-with-aspect-ratio inside a flex container with both
// dims constrained" cleanly, so we observe the stage size and compute it.
const stageEl    = ref(null)
const stageDims  = ref({ w: 0, h: 0 })
const FRAME_PAD  = 80   // breathing room inside the stage (40 each side)

const RATIO_MAP = { '16:9': 16/9, '1:1': 1, '3:4': 3/4 }

const INSPECTOR_W = 280

const frameStyle = computed(() => {
  const aspect = RATIO_MAP[exportRatio.value] || 16/9
  const inspectorVisible = sceneMode.value && !!selectedKeyframe.value
  const inspOff = inspectorVisible ? INSPECTOR_W : 0
  const aw = Math.max(0, stageDims.value.w - FRAME_PAD - inspOff)
  const ah = Math.max(0, stageDims.value.h - FRAME_PAD)
  if (aw <= 0 || ah <= 0) return { width: '0px', height: '0px', background: bgColor.value }
  let w, h
  if (aw / ah > aspect) { h = ah; w = h * aspect }
  else                  { w = aw; h = w / aspect }
  return {
    width:  `${Math.floor(w)}px`,
    height: `${Math.floor(h)}px`,
    background: bgColor.value,
  }
})

let stageRO = null
onMounted(() => {
  const tryInit = () => {
    if (!stageEl.value) { setTimeout(tryInit, 50); return }
    const update = () => {
      stageDims.value = {
        w: stageEl.value.clientWidth,
        h: stageEl.value.clientHeight,
      }
    }
    update()
    stageRO = new ResizeObserver(update)
    stageRO.observe(stageEl.value)
  }
  tryInit()
})
onUnmounted(() => stageRO?.disconnect())

// SVG transform string: scale + translate around viewBox center
// Short-circuited to '' when the transform is identity, so the browser's
// native (untransformed) rendering pipeline is used — pixel-perfect parity
// with static viewer mode.
const sceneTransform = computed(() => {
  if (!sceneMode.value) return ''
  const s = liveScale.value
  const p = livePosition.value
  if (s === 1 && p.x === 0 && p.y === 0) return ''
  const [, , vw, vh] = viewBox.value.split(' ').map(Number)
  const cx = vw / 2, cy = vh / 2
  return `translate(${p.x} ${p.y}) translate(${cx} ${cy}) scale(${s}) translate(${-cx} ${-cy})`
})

// ── Derived viz data (from liveDeformedSegments — tracer applied) ─────
const handleLines = computed(() => {
  const lines = []
  for (const s of liveDeformedSegments.value) {
    if (s.type === 'C') {
      lines.push({ ax: s.x1,  ay: s.y1,  bx: s.cp1x, by: s.cp1y })
      lines.push({ ax: s.x2,  ay: s.y2,  bx: s.cp2x, by: s.cp2y })
    } else if (s.type === 'Q') {
      lines.push({ ax: s.x1,  ay: s.y1,  bx: s.cpx,  by: s.cpy  })
      lines.push({ ax: s.x2,  ay: s.y2,  bx: s.cpx,  by: s.cpy  })
    }
  }
  return lines
})

// Each control point keeps a stable `key` — the source coordinate slot in
// the ORIGINAL segments array. That key lets us look up where this point
// lives in any keyframe's segments array, so dragging stays coherent.
// Returns the shapeGroup index a given segment index belongs to, or -1
function groupIndexForSegIdx(segIdx) {
  const groups = shapeGroups.value
  for (let i = 0; i < groups.length; i++) {
    if (segIdx >= groups[i].from && segIdx <= groups[i].to) return i
  }
  return -1
}

const controlPoints = computed(() => {
  const map = new Map()                        // dedup-key → { x, y, slots, groupIdx, key }
  const add = (x, y, segIdx, fx, fy) => {
    const k = `${Math.round(x * 10)},${Math.round(y * 10)}`
    let entry = map.get(k)
    if (!entry) {
      entry = { x, y, slots: [], key: k, groupIdx: groupIndexForSegIdx(segIdx) }
      map.set(k, entry)
    }
    entry.slots.push({ segIdx, fx, fy })
  }
  liveDeformedSegments.value.forEach((s, i) => {
    if (s.type === 'M') { add(s.x, s.y, i, 'x', 'y') }
    if (s.type === 'C') {
      add(s.x1,  s.y1,  i, 'x1',  'y1')
      add(s.cp1x,s.cp1y,i, 'cp1x','cp1y')
      add(s.cp2x,s.cp2y,i, 'cp2x','cp2y')
      add(s.x2,  s.y2,  i, 'x2',  'y2')
    }
    if (s.type === 'Q') {
      add(s.x1, s.y1, i, 'x1','y1')
      add(s.cpx,s.cpy,i, 'cpx','cpy')
      add(s.x2, s.y2, i, 'x2','y2')
    }
    if (s.type === 'L' || s.type === 'A') {
      add(s.x1, s.y1, i, 'x1','y1')
      add(s.x2, s.y2, i, 'x2','y2')
    }
  })
  return [...map.values()]
})

// Only keep labels that are at least 10× the font size apart from each other
const labeledPoints = computed(() => {
  const minDist = fs.value * 10
  const kept = []
  for (const pt of controlPoints.value) {
    const clash = kept.some(p => {
      const dx = p.x - pt.x, dy = p.y - pt.y
      return Math.sqrt(dx * dx + dy * dy) < minDist
    })
    if (!clash) kept.push(pt)
  }
  return kept
})

// Re-emit live (tracer-deformed) segments as `d` strings for the rendered <path>s.
// In static mode (or when a non-zero tracer would otherwise be a no-op), we
// fall back to the parsed pathDs to preserve the original SVG's exact d-string
// formatting where possible.
const livePathDs = computed(() => {
  if (!sceneMode.value || pathKeyframes.value.length === 0) return pathDs.value
  return segmentsToPathDs(liveDeformedSegments.value)
})

// ── Track accessors ───────────────────────────────────────
function trackArr(track) {
  if (track === 'scale')    return scaleKeyframes
  if (track === 'position') return positionKeyframes
  return pathKeyframes
}
const selectedKeyframe = computed(() => {
  const arr = trackArr(selectedTrack.value).value
  return arr[selectedKfIdx.value] || null
})

// ── Inspector draft refs (local state, committed on blur/change) ──
// Local refs decoupled from reactivity. The user types into these freely;
// commit functions write back to the actual keyframe.
const draftTime  = ref(0)
const draftScale = ref(1)
const draftPosX  = ref(0)
const draftPosY  = ref(0)

// Sync drafts whenever the selected keyframe — or the in-flight drag
// preview — changes. Time goes through `kfDisplayTime()` so the inspector
// reflects the live drag preview, not just the committed `kf.time`.
//   - `selectedKeyframe` (deep): catches external mutations (paste, undo, preset, etc.).
//   - `dragState.previewTimes` + `dragState.active`: catches in-flight kf drags
//     where `kf.time` is intentionally untouched until pointerup.
watch(
  [
    selectedKeyframe,
    () => dragState.value.previewTimes,
    () => dragState.value.active,
  ],
  () => {
    const kf = selectedKeyframe.value
    if (!kf) return
    draftTime.value = kfDisplayTime(kf)
    if (selectedTrack.value === 'scale') draftScale.value = kf.value
    if (selectedTrack.value === 'position') {
      draftPosX.value = kf.value.x
      draftPosY.value = kf.value.y
    }
  },
  { immediate: true, deep: true },
)

function commitDraftTime() {
  updateSelectedKfTime(draftTime.value)
}
function commitDraftScale() {
  const kf = selectedKeyframe.value
  if (!kf || selectedTrack.value !== 'scale') return
  pushHistory()
  kf.value = Math.max(0.05, Number(draftScale.value) || 1)
  scaleKeyframes.value = [...scaleKeyframes.value]
}
function commitDraftPos() {
  const kf = selectedKeyframe.value
  if (!kf || selectedTrack.value !== 'position') return
  pushHistory()
  kf.value = {
    x: Number(draftPosX.value) || 0,
    y: Number(draftPosY.value) || 0,
  }
  positionKeyframes.value = [...positionKeyframes.value]
}

const canDeleteSelected = computed(() => !!selectedKeyframe.value)


// Active shape for the highlighted group(s) — drives the inspector "active"
// button highlight. When 'All' is the active group: returns the shape if every
// group shares it, else returns null (mixed → no button is highlighted).
const shapeForCurrentGroup = computed(() => {
  const kf = pathKeyframes.value[selectedKfIdx.value]
  if (!kf || selectedTrack.value !== 'path') return null
  const arr = Array.isArray(kf.shapes) ? kf.shapes : null
  if (!arr) return kf.shape || 'original'   // legacy keyframe migration
  if (selectedShapeGroup.value !== null) return arr[selectedShapeGroup.value] || 'original'
  // 'All' selected → return common value or null
  const first = arr[0] || 'original'
  return arr.every(s => (s || 'original') === first) ? first : null
})

// Apply a shape to ONE group, or to ALL groups when groupIdx === null.
function applyShapeToGroup(groupIdx, shape) {
  const kf = pathKeyframes.value[selectedKfIdx.value]
  if (!kf || selectedTrack.value !== 'path') return
  if (!shapeGroups.value.length)            return
  pushHistory()

  // Make sure the keyframe has a per-group shapes[] array
  if (!Array.isArray(kf.shapes)) kf.shapes = shapeGroups.value.map(() => 'original')

  const indices = groupIdx === null
    ? shapeGroups.value.map((_, i) => i)
    : [groupIdx]

  for (const i of indices) {
    const g = shapeGroups.value[i]
    if (!g) continue
    reshapeSegmentRange(kf.segments, segments.value, g.from, g.to, shape)
    kf.shapes[i] = shape
  }

  pathKeyframes.value = [...pathKeyframes.value]
  const labels = { original: 'forme initiale', square: 'carré', circle: 'rond', rectangle: 'rectangle' }
  const target = groupIdx === null ? 'all groups' : `group ${groupIdx + 1}`
  showToast(`${labels[shape] || shape} → ${target}`, 'success')
}

// ── Tracer (Curve slider) ─────────────────────────────────
// Per-group, lives on the path keyframe alongside `shapes`. The slider in
// the inspector edits the value for the currently-selected group ('All'
// applies the same value to every group).

// What value should the slider show right now?
//  - selected group set: that group's tracer
//  - 'All' selected: common value across all groups, else 0
const tracerForCurrentGroup = computed(() => {
  const kf = pathKeyframes.value[selectedKfIdx.value]
  if (!kf || selectedTrack.value !== 'path') return 0
  const arr = Array.isArray(kf.tracers) ? kf.tracers : null
  if (!arr) return 0
  if (selectedShapeGroup.value !== null) return arr[selectedShapeGroup.value] || 0
  // 'All' — return common value if every entry matches, else 0 (mixed)
  const first = arr[0] || 0
  return arr.every(v => (v || 0) === first) ? first : 0
})

function setTracerForGroup(groupIdx, value) {
  const kf = pathKeyframes.value[selectedKfIdx.value]
  if (!kf || selectedTrack.value !== 'path') return
  if (!shapeGroups.value.length)            return

  // Clamp to slider range
  const v = Math.max(0, Math.min(1, Number(value) || 0))

  // Don't push history mid-drag — slider drag fires onInput on every step.
  // Only push once when the value actually starts changing from a stable point.
  // Simple debounce: push if more than 400 ms since last push.
  const now = performance.now()
  if (!setTracerForGroup._lastPush || now - setTracerForGroup._lastPush > 400) {
    pushHistory()
  }
  setTracerForGroup._lastPush = now

  if (!Array.isArray(kf.tracers)) kf.tracers = shapeGroups.value.map(() => 0)
  const indices = groupIdx === null
    ? shapeGroups.value.map((_, i) => i)
    : [groupIdx]
  for (const i of indices) kf.tracers[i] = v
  pathKeyframes.value = [...pathKeyframes.value]
}

function resetTracerForGroup(groupIdx) {
  setTracerForGroup(groupIdx, 0)
  showToast(groupIdx === null ? 'Curve reset (all groups)' : `Curve reset (group ${groupIdx + 1})`)
}

function updatePathKeyframeFromCurrent() {
  const kf = pathKeyframes.value[selectedKfIdx.value]
  if (!kf || selectedTrack.value !== 'path') return
  pushHistory()
  kf.segments = deepClone(segments.value)
  pathKeyframes.value = [...pathKeyframes.value]
  showToast('Reset to original')
}

// ── Scene helpers ─────────────────────────────────────────

const playheadPct = computed(() =>
  Math.max(0, Math.min(100, (currentTime.value / sceneDuration.value) * 100))
)

const rulerTicks = computed(() => {
  const D = sceneDuration.value
  // pick a major-tick step that produces 4-10 majors
  const candidates = [0.25, 0.5, 1, 2, 5, 10]
  let majorStep = candidates[0]
  for (const c of candidates) { if (D / c <= 10) { majorStep = c; break } }
  const minorStep = majorStep / 4
  const ticks = []
  for (let t = 0; t <= D + 1e-6; t += minorStep) {
    ticks.push({ t: +t.toFixed(2), major: Math.abs(t / majorStep - Math.round(t / majorStep)) < 1e-6 })
  }
  return ticks
})

const hasKeyframeAtPlayhead = computed(() =>
  pathKeyframes.value.some(k => Math.abs(k.time - currentTime.value) < 0.05)
)

// Sort + return playhead-near keyframe index, or -1
function findKfAt(time, kfs, eps = 0.05) {
  for (let i = 0; i < kfs.length; i++) if (Math.abs(kfs[i].time - time) < eps) return i
  return -1
}

// Playback
let playRaf = null
function togglePlay() {
  if (isPlaying.value) {
    isPlaying.value = false
    if (playRaf) cancelAnimationFrame(playRaf)
    playRaf = null
    return
  }
  if (currentTime.value >= sceneDuration.value) currentTime.value = 0
  isPlaying.value = true
  let last = performance.now()
  const tick = (now) => {
    if (!isPlaying.value) return
    const dt = (now - last) / 1000
    last = now
    currentTime.value = Math.min(sceneDuration.value, currentTime.value + dt)
    if (currentTime.value >= sceneDuration.value) {
      isPlaying.value = false
      playRaf = null
      return
    }
    playRaf = requestAnimationFrame(tick)
  }
  playRaf = requestAnimationFrame(tick)
}

// Click anywhere on a track row (or the ruler) to scrub the playhead
function onTrackClick(e, track) {
  const row = e.currentTarget
  const rect = row.getBoundingClientRect()
  const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1)
  currentTime.value = ratio * sceneDuration.value
  if (track) {
    selectedTrack.value = track
    const idx = findKfAt(currentTime.value, trackArr(track).value, sceneDuration.value * 0.01)
    selectedKfIdx.value = idx >= 0 ? idx : -1
  }
}

// Snapshot current liveSegments at the playhead
function addPathKeyframe() {
  if (segments.value.length === 0) return
  pushHistory()
  const t = currentTime.value
  const existing = findKfAt(t, pathKeyframes.value)
  const snapshot = deepClone(liveSegments.value)
  if (existing >= 0) {
    pathKeyframes.value[existing].segments = snapshot
    selectedTrack.value = 'path'
    selectedKfIdx.value = existing
    showToast(`Updated path keyframe at ${fmtTime(t)}`)
  } else {
    // Inherit current live tracers so the new keyframe matches what's on screen
    pathKeyframes.value.push({
      time: t,
      segments: snapshot,
      shapes:   shapeGroups.value.map(() => 'original'),
      tracers:  Array.isArray(liveTracers.value) ? [...liveTracers.value] : shapeGroups.value.map(() => 0),
    })
    pathKeyframes.value.sort((a, b) => a.time - b.time)
    selectedTrack.value = 'path'
    selectedKfIdx.value = findKfAt(t, pathKeyframes.value)
    showToast(`Added path keyframe at ${fmtTime(t)}`, 'success')
  }
}

function addScaleKeyframe() {
  pushHistory()
  const t = currentTime.value
  const existing = findKfAt(t, scaleKeyframes.value)
  const value = liveScale.value || 1
  if (existing >= 0) {
    scaleKeyframes.value[existing].value = value
    selectedTrack.value = 'scale'
    selectedKfIdx.value = existing
    showToast(`Updated scale keyframe at ${fmtTime(t)}`)
  } else {
    scaleKeyframes.value.push({ time: t, value })
    scaleKeyframes.value.sort((a, b) => a.time - b.time)
    selectedTrack.value = 'scale'
    selectedKfIdx.value = findKfAt(t, scaleKeyframes.value)
    showToast(`Added scale keyframe at ${fmtTime(t)}`, 'success')
  }
}

function addPositionKeyframe() {
  pushHistory()
  const t = currentTime.value
  const existing = findKfAt(t, positionKeyframes.value)
  const value = { ...(livePosition.value || { x: 0, y: 0 }) }
  if (existing >= 0) {
    positionKeyframes.value[existing].value = value
    selectedTrack.value = 'position'
    selectedKfIdx.value = existing
    showToast(`Updated position keyframe at ${fmtTime(t)}`)
  } else {
    positionKeyframes.value.push({ time: t, value })
    positionKeyframes.value.sort((a, b) => a.time - b.time)
    selectedTrack.value = 'position'
    selectedKfIdx.value = findKfAt(t, positionKeyframes.value)
    showToast(`Added position keyframe at ${fmtTime(t)}`, 'success')
  }
}

function addKeyframeForActiveTrack() {
  console.log('[bezier] addKeyframeForActiveTrack', { track: selectedTrack.value, t: currentTime.value })
  if (selectedTrack.value === 'scale')    return addScaleKeyframe()
  if (selectedTrack.value === 'position') return addPositionKeyframe()
  return addPathKeyframe()
}

function deleteSelectedKeyframe() {
  const arr = trackArr(selectedTrack.value).value
  const i = selectedKfIdx.value
  if (i < 0 || i >= arr.length) {
    showToast('No keyframe selected', 'error')
    return
  }
  pushHistory()
  const removedTime = arr[i].time
  arr.splice(i, 1)
  selectedKfIdx.value = -1
  showToast(`Deleted ${selectedTrack.value} keyframe at ${fmtTime(removedTime)}`)
}

// Wipe every track to empty
function resetScene() {
  pushHistory()
  scaleKeyframes.value    = []
  positionKeyframes.value = []
  pathKeyframes.value     = []
  currentTime.value       = 0
  isPlaying.value         = false
  selectedTrack.value     = 'path'
  selectedKfIdx.value     = -1
  showToast('Scene reset')
}

// Update the time of the selected keyframe (re-sorts the array)
function updateSelectedKfTime(newTime) {
  const arr = trackArr(selectedTrack.value).value
  const kf  = arr[selectedKfIdx.value]
  if (!kf) return
  pushHistory()
  kf.time = Math.max(0, Math.min(sceneDuration.value, Number(newTime) || 0))
  arr.sort((a, b) => a.time - b.time)
  selectedKfIdx.value = arr.indexOf(kf)
}

// Convert a screen-space point into the SVG's viewBox space
function screenToSvg(clientX, clientY) {
  const svg = vizSvg.value
  if (!svg) return { x: 0, y: 0 }
  const pt = svg.createSVGPoint()
  pt.x = clientX
  pt.y = clientY
  const ctm = svg.getScreenCTM()
  if (!ctm) return { x: 0, y: 0 }
  const inv = ctm.inverse()
  const out = pt.matrixTransform(inv)
  return { x: out.x, y: out.y }
}

// Mouse-down on a square → start drag editing
function onPointMouseDown(e, pt) {
  e.preventDefault()
  e.stopPropagation()

  // Push history once at drag start (mousemove will mutate, mouseup commits)
  pushHistory()

  // Make sure the keyframe at the playhead exists; if not, create one
  let idx = findKfAt(currentTime.value, pathKeyframes.value)
  if (idx < 0) {
    pathKeyframes.value.push({
      time: currentTime.value,
      segments: deepClone(liveSegments.value),
      shapes:   shapeGroups.value.map(() => 'original'),
      tracers:  Array.isArray(liveTracers.value) ? [...liveTracers.value] : shapeGroups.value.map(() => 0),
    })
    pathKeyframes.value.sort((a, b) => a.time - b.time)
    idx = findKfAt(currentTime.value, pathKeyframes.value)
  }
  selectedTrack.value = 'path'
  selectedKfIdx.value = idx

  const start = screenToSvg(e.clientX, e.clientY)
  dragging.value = {
    kfIdx: idx,
    slots: pt.slots,            // all (segIdx, fx, fy) tuples this point fills
    grabDx: pt.x - start.x,
    grabDy: pt.y - start.y,
  }

  const onMove = (ev) => {
    if (!dragging.value) return
    const cur = screenToSvg(ev.clientX, ev.clientY)
    const nx  = cur.x + dragging.value.grabDx
    const ny  = cur.y + dragging.value.grabDy
    const kf  = pathKeyframes.value[dragging.value.kfIdx]
    if (!kf) return
    // Mutate every slot pointing at this dedup'd point
    for (const slot of dragging.value.slots) {
      const seg = kf.segments[slot.segIdx]
      if (!seg) continue
      seg[slot.fx] = nx
      seg[slot.fy] = ny
    }
    // Force reactivity
    pathKeyframes.value = [...pathKeyframes.value]
  }
  const onUp = () => {
    dragging.value = null
    window.removeEventListener('mousemove', onMove)
    window.removeEventListener('mouseup', onUp)
  }
  window.addEventListener('mousemove', onMove)
  window.addEventListener('mouseup', onUp)
}

// ── Clipboard: copy/paste/duplicate selected keyframe ───
function copySelectedKeyframe() {
  if (!selectedKeyframe.value) return
  clipboard.value = {
    track: selectedTrack.value,
    kf:    deepClone(selectedKeyframe.value),
  }
  showToast(`Copied ${selectedTrack.value} keyframe`)
}

function pasteKeyframe() {
  if (!clipboard.value) return
  if (clipboard.value.track !== selectedTrack.value) {
    showToast(`Cannot paste ${clipboard.value.track} into ${selectedTrack.value}`, 'error')
    return
  }
  pushHistory()
  const arr   = trackArr(selectedTrack.value).value
  const t     = currentTime.value
  const fresh = deepClone(clipboard.value.kf)
  fresh.time  = t
  // Replace any existing keyframe at this time
  const exi = findKfAt(t, arr)
  if (exi >= 0) arr.splice(exi, 1)
  arr.push(fresh)
  arr.sort((a, b) => a.time - b.time)
  selectedKfIdx.value = arr.indexOf(fresh)
  showToast(`Pasted at ${fmtTime(t)}`)
}

function duplicateSelectedKeyframe() {
  if (!selectedKeyframe.value) return
  pushHistory()
  const arr   = trackArr(selectedTrack.value).value
  const FRAME = 1 / 30
  const fresh = deepClone(selectedKeyframe.value)
  fresh.time  = Math.min(sceneDuration.value, selectedKeyframe.value.time + FRAME)
  // If a kf already exists at the destination, nudge by additional frames
  while (findKfAt(fresh.time, arr, 0.005) >= 0 && fresh.time < sceneDuration.value) {
    fresh.time = Math.min(sceneDuration.value, fresh.time + FRAME)
  }
  arr.push(fresh)
  arr.sort((a, b) => a.time - b.time)
  selectedKfIdx.value = arr.indexOf(fresh)
  currentTime.value   = fresh.time
  showToast('Duplicated keyframe')
}

// 2-focus camera preset — fills scale + position to recreate the auto camera
function applyCameraPreset() {
  pushHistory()
  const D = sceneDuration.value
  const pts = controlPoints.value
  if (pts.length === 0) return

  const xs = pts.map(p => p.x)
  const midX = (Math.min(...xs) + Math.max(...xs)) / 2
  const g1 = pts.filter(p => p.x <= midX)
  const g2 = pts.filter(p => p.x >  midX)

  const bbox = (group) => {
    if (!group.length) return null
    const xs = group.map(p => p.x), ys = group.map(p => p.y)
    return {
      cx: (Math.min(...xs) + Math.max(...xs)) / 2,
      cy: (Math.min(...ys) + Math.max(...ys)) / 2,
      w:  Math.max(...xs) - Math.min(...xs),
      h:  Math.max(...ys) - Math.min(...ys),
    }
  }
  const [, , vw, vh] = viewBox.value.split(' ').map(Number)
  const vbCx = vw / 2, vbCy = vh / 2

  const bb1 = bbox(g1) || { cx: vbCx, cy: vbCy, w: vw, h: vh }
  const bb2 = bbox(g2) || { cx: vbCx, cy: vbCy, w: vw, h: vh }

  // Scale = how much we zoom in relative to full SVG
  const zoom = (bb) => Math.min(vw / (bb.w * 1.6), vh / (bb.h * 1.6))

  const z1   = zoom(bb1), z2 = zoom(bb2)
  const off1 = { x: vbCx - bb1.cx, y: vbCy - bb1.cy }
  const off2 = { x: vbCx - bb2.cx, y: vbCy - bb2.cy }

  scaleKeyframes.value = [
    { time: 0,        value: z1 },
    { time: D * 0.32, value: z1 },
    { time: D * 0.48, value: z2 },
    { time: D * 0.72, value: z2 },
    { time: D * 0.88, value: 1  },
    { time: D,        value: 1  },
  ]
  positionKeyframes.value = [
    { time: 0,        value: off1 },
    { time: D * 0.32, value: off1 },
    { time: D * 0.48, value: off2 },
    { time: D * 0.72, value: off2 },
    { time: D * 0.88, value: { x: 0, y: 0 } },
    { time: D,        value: { x: 0, y: 0 } },
  ]
}

// ── Keyboard shortcuts ────────────────────────────────────
function isTypingTarget(el) {
  if (!el) return false
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

function stepPlayhead(deltaSec) {
  currentTime.value = Math.max(0, Math.min(sceneDuration.value, currentTime.value + deltaSec))
}

// Nudge ALL selected keyframes by deltaSec, clamped to [0, sceneDuration].
// One history entry per nudge "burst" (debounced via NUDGE_DEBOUNCE_MS).
let nudgeWindowTimer = null
const NUDGE_DEBOUNCE_MS = 800

function nudgeSelectedKfs(deltaSec) {
  if (selectedKfs.value.size === 0) return false
  const movable = [...selectedKfs.value]
  if (movable.length === 0) return false

  // Group bounds clamp
  const min = Math.min(...movable.map(k => k.time))
  const max = Math.max(...movable.map(k => k.time))
  let dt = deltaSec
  if (min + dt < 0)                       dt = -min
  if (max + dt > sceneDuration.value)     dt = sceneDuration.value - max
  if (dt === 0) return true

  // One history entry per burst — push at the start of a new burst window
  if (nudgeWindowTimer === null) pushHistory()
  clearTimeout(nudgeWindowTimer)
  nudgeWindowTimer = setTimeout(() => { nudgeWindowTimer = null }, NUDGE_DEBOUNCE_MS)

  const dirtyTracks = new Set()
  for (const kf of movable) {
    kf.time += dt
    const t = trackOfKf(kf)
    if (t) dirtyTracks.add(t)
  }
  for (const t of dirtyTracks) trackArr(t).value.sort((a, b) => a.time - b.time)
  pathKeyframes.value     = [...pathKeyframes.value]
  scaleKeyframes.value    = [...scaleKeyframes.value]
  positionKeyframes.value = [...positionKeyframes.value]
  return true
}

function jumpToAdjacentKeyframe(dir) {
  const arr = trackArr(selectedTrack.value).value
  if (!arr.length) return
  const sorted = [...arr].sort((a, b) => a.time - b.time)
  if (dir > 0) {
    const next = sorted.find(k => k.time > currentTime.value + 1e-3)
    if (next) {
      currentTime.value = next.time
      selectedKfIdx.value = trackArr(selectedTrack.value).value.indexOf(next)
    }
  } else {
    const prev = [...sorted].reverse().find(k => k.time < currentTime.value - 1e-3)
    if (prev) {
      currentTime.value = prev.time
      selectedKfIdx.value = trackArr(selectedTrack.value).value.indexOf(prev)
    }
  }
}

function handleKeydown(e) {
  if (isTypingTarget(e.target)) return                      // never hijack typing
  if (!loaded.value) return                                 // no file loaded yet

  const cmd = e.metaKey || e.ctrlKey
  const FRAME = 1 / 30

  // Cmd/Ctrl + key
  if (cmd) {
    const k = e.key.toLowerCase()
    if (k === 'z' && e.shiftKey) { e.preventDefault(); redoAction(); return }
    if (k === 'z')               { e.preventDefault(); undo();       return }
    if (k === 'y')               { e.preventDefault(); redoAction(); return }
    if (k === 'c')               { e.preventDefault(); copySelectedKeyframe(); return }
    if (k === 'v')               { e.preventDefault(); pasteKeyframe();        return }
    if (k === 'd')               { e.preventDefault(); duplicateSelectedKeyframe(); return }
    return
  }

  // Single keys
  switch (e.key) {
    case ' ':
      if (sceneMode.value) { e.preventDefault(); togglePlay() }
      return
    case 'ArrowLeft':
      if (sceneMode.value) {
        e.preventDefault()
        const d = e.shiftKey ? -1 : -FRAME
        if (selectedKfs.value.size > 0 && nudgeSelectedKfs(d)) return
        stepPlayhead(d)
      }
      return
    case 'ArrowRight':
      if (sceneMode.value) {
        e.preventDefault()
        const d = e.shiftKey ? 1 : FRAME
        if (selectedKfs.value.size > 0 && nudgeSelectedKfs(d)) return
        stepPlayhead(d)
      }
      return
    case ',':
      if (sceneMode.value) { e.preventDefault(); jumpToAdjacentKeyframe(-1) }
      return
    case '.':
      if (sceneMode.value) { e.preventDefault(); jumpToAdjacentKeyframe(1) }
      return
    case 'Home':
      if (sceneMode.value) { e.preventDefault(); currentTime.value = 0 }
      return
    case 'End':
      if (sceneMode.value) { e.preventDefault(); currentTime.value = sceneDuration.value }
      return
    case 'k':
    case 'K':
      if (sceneMode.value) { e.preventDefault(); addKeyframeForActiveTrack() }
      return
    case 'Delete':
    case 'Backspace':
      if (sceneMode.value) { e.preventDefault(); deleteSelectedKeyframe() }
      return
    case 'Escape':
      if (easingPickerOpen.value) { e.preventDefault(); easingPickerOpen.value = false; return }
      if (selectedKfIdx.value >= 0) { e.preventDefault(); selectedKfIdx.value = -1 }
      return
    case 's':
    case 'S':
      e.preventDefault(); sceneMode.value = !sceneMode.value
      return
    case '1':
      if (sceneMode.value) { e.preventDefault(); selectedTrack.value = 'path' }
      return
    case '2':
      if (sceneMode.value) { e.preventDefault(); selectedTrack.value = 'scale' }
      return
    case '3':
      if (sceneMode.value) { e.preventDefault(); selectedTrack.value = 'position' }
      return
  }
}

onMounted(()   => window.addEventListener('keydown', handleKeydown))
onUnmounted(() => window.removeEventListener('keydown', handleKeydown))

// Templates use `fmt(...)` for coordinate label formatting (2 sig figs).
const fmt = fmtSig

function parseSVGFile(svgStr) {
  const parser = new DOMParser()
  const doc    = parser.parseFromString(svgStr, 'image/svg+xml')
  const svgEl  = doc.querySelector('svg')

  // ViewBox
  let vb = svgEl.getAttribute('viewBox')
  if (!vb) {
    const w = parseFloat(svgEl.getAttribute('width')  || '100')
    const h = parseFloat(svgEl.getAttribute('height') || '100')
    vb = `0 0 ${w} ${h}`
  }
  // 20% padding so labels near the edges always have room
  const [vx, vy, vw, vh] = vb.split(' ').map(Number)
  const px = vw * 0.20
  const py = vh * 0.20
  viewBox.value = `${vx - px} ${vy - py} ${vw + px * 2} ${vh + py * 2}`

  // Extract VISIBLE, NON-DUPLICATE <path> d attributes.
  //
  // Two filters guard against the classic "logo renders ghosted" failure mode:
  //   1. Paths inside non-rendering contexts (<defs>, <symbol>, <clipPath>,
  //      <mask>, <marker>, <pattern>) are part of the file but never drawn
  //      by a normal SVG renderer. Without filtering, we'd paint them on top
  //      of the visible paths, which manifests as overlapping ghosts.
  //   2. Author-doubled paths (a fill copy + a stroke copy of the same shape,
  //      common in logos that want a layered look) collapse to one in our
  //      gray-stroke-only render. Exact d-string dedup keeps just the first.
  const NON_RENDERED = new Set(['defs', 'symbol', 'clippath', 'mask', 'marker', 'pattern'])
  const pathEls  = doc.querySelectorAll('path')
  const allDs    = []
  const allSegs  = []
  const seen     = new Set()
  for (const el of pathEls) {
    // Skip paths nested inside non-rendering definition contexts
    let inNonRendered = false
    for (let p = el.parentElement; p; p = p.parentElement) {
      if (NON_RENDERED.has(p.localName?.toLowerCase())) { inNonRendered = true; break }
    }
    if (inNonRendered) continue

    // Skip explicitly hidden paths
    if (el.getAttribute('display') === 'none')      continue
    if (el.getAttribute('visibility') === 'hidden') continue
    const styleAttr = el.getAttribute('style') || ''
    if (/display\s*:\s*none/.test(styleAttr))      continue
    if (/visibility\s*:\s*hidden/.test(styleAttr)) continue

    const d = el.getAttribute('d')
    if (!d) continue
    if (seen.has(d)) continue        // exact-string dedup
    seen.add(d)

    allDs.push(d)
    allSegs.push(...parsePathD(d))
  }
  pathDs.value      = allDs
  segments.value    = allSegs
  shapeGroups.value = computeShapeGroups(allSegs)

  // Scene starts EMPTY — the user explicitly creates each keyframe.
  // When the path track is empty, `liveSegments` falls back to the parsed
  // `segments.value`, so the SVG renders correctly as a static preview.
  pathKeyframes.value      = []
  selectedKfIdx.value      = -1
  selectedShapeGroup.value = null   // 'All' by default

  // Reset other tracks
  scaleKeyframes.value    = []
  positionKeyframes.value = []
  currentTime.value       = 0
  isPlaying.value         = false

  // Wipe undo/redo on new SVG
  history.value = []
  redo.value    = []
  clipboard.value = null
  selectedKfs.value = new Set()
}

// ── File handling ─────────────────────────────────────────
// `<DropZone>` emits a `file` event with the chosen File object.
const loadFile = (file) => {
  filename.value = file.name
  const reader = new FileReader()
  reader.onload = (e) => {
    parseSVGFile(e.target.result)
    loaded.value = true
  }
  reader.readAsText(file)
}

const reset = () => {
  loaded.value    = false
  pathDs.value    = []
  segments.value  = []
  filename.value  = ''
}

// Hex-input handler — delegates to the style store
const onHexInput = (e, target) => style.setHex(target, e.target.value)

// ── Export ────────────────────────────────────────────────
const RATIOS = {
  '16:9': { w: 1920, h: 1080 },
  '1:1':  { w: 1080, h: 1080 },
  '3:4':  { w: 810,  h: 1080 },
}

const buildExportSVG = () => {
  const el = vizSvg.value
  if (!el) return null

  const { w: outW, h: outH } = RATIOS[exportRatio.value]
  const [vx, vy, vw, vh] = viewBox.value.split(' ').map(Number)
  const svgAspect = vw / vh
  const outAspect = outW / outH

  let newVx, newVy, newVw, newVh
  if (svgAspect < outAspect) {
    // SVG narrower than output — pad left/right
    newVw = vh * outAspect
    newVh = vh
    newVx = vx - (newVw - vw) / 2
    newVy = vy
  } else {
    // SVG wider — pad top/bottom
    newVw = vw
    newVh = vw / outAspect
    newVx = vx
    newVy = vy - (newVh - vh) / 2
  }

  const clone = el.cloneNode(true)
  clone.setAttribute('width', outW)
  clone.setAttribute('height', outH)
  clone.setAttribute('viewBox', `${newVx} ${newVy} ${newVw} ${newVh}`)

  // Inject embedded @font-face for export so the font travels with the file
  if (fontFaceCSS.value) {
    const defs  = document.createElementNS('http://www.w3.org/2000/svg', 'defs')
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style')
    style.textContent = fontFaceCSS.value
    defs.appendChild(style)
    clone.insertBefore(defs, clone.firstChild)
  }

  // Background rect
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
  bg.setAttribute('x', newVx)
  bg.setAttribute('y', newVy)
  bg.setAttribute('width', newVw)
  bg.setAttribute('height', newVh)
  bg.setAttribute('fill', bgColor.value)
  clone.insertBefore(bg, clone.firstChild)

  return new XMLSerializer().serializeToString(clone)
}

const exportSVG = () => {
  const str = buildExportSVG()
  if (!str) return
  const blob = new Blob([str], { type: 'image/svg+xml' })
  const a    = document.createElement('a')
  a.href     = URL.createObjectURL(blob)
  a.download = `bezier_${exportRatio.value.replace(':', 'x')}.svg`
  a.click()
  URL.revokeObjectURL(a.href)
}

const exportPNG = async () => {
  const str = buildExportSVG()
  if (!str) return

  const { w, h } = RATIOS[exportRatio.value]
  const canvas   = document.createElement('canvas')
  canvas.width   = w
  canvas.height  = h
  const ctx      = canvas.getContext('2d')
  ctx.fillStyle  = bgColor.value
  ctx.fillRect(0, 0, w, h)

  const blob = new Blob([str], { type: 'image/svg+xml' })
  const url  = URL.createObjectURL(blob)
  const img  = new Image()

  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url })
  ctx.drawImage(img, 0, 0, w, h)
  URL.revokeObjectURL(url)

  canvas.toBlob((b) => {
    const a    = document.createElement('a')
    a.href     = URL.createObjectURL(b)
    a.download = `bezier_${exportRatio.value.replace(':', 'x')}.png`
    a.click()
  }, 'image/png')
}


// Paint the LIVE scene (at the current `currentTime`) onto a 2D canvas.
// This is what powers the scene export — it reads from every reactive
// computed (liveDeformedSegments, controlPoints, etc.) so anything the
// user has done via the timeline is faithfully reproduced.
function drawSceneToCanvas(ctx, W, H) {
  // Background (matches the on-screen scene-frame color)
  ctx.fillStyle = bgColor.value
  ctx.fillRect(0, 0, W, H)

  // ViewBox → canvas mapping (fit-contain, centered)
  const [vx, vy, vw, vh] = viewBox.value.split(' ').map(Number)
  const k  = Math.min(W / vw, H / vh)
  const ox = W / 2 - (vx + vw / 2) * k
  const oy = H / 2 - (vy + vh / 2) * k

  ctx.save()
  ctx.setTransform(k, 0, 0, k, ox, oy)

  // Scene transform (scale + translate around viewBox center) — mirrors the
  // <g transform="..."> in the live SVG.
  const ls = liveScale.value
  const lp = livePosition.value
  const cx = vx + vw / 2, cy = vy + vh / 2
  ctx.translate(lp.x, lp.y)
  ctx.translate(cx, cy)
  ctx.scale(ls, ls)
  ctx.translate(-cx, -cy)

  const sw = strokeW.value
  ctx.lineCap  = 'round'
  ctx.lineJoin = 'round'

  // Original SVG paths (gray — the static backdrop)
  ctx.strokeStyle = '#c8c8c8'
  ctx.lineWidth   = sw
  for (const d of livePathDs.value) ctx.stroke(new Path2D(d))

  // Handle lines (anchor → control point), 40% alpha
  ctx.globalAlpha = 0.4
  ctx.strokeStyle = lineColor.value
  ctx.lineWidth   = sw
  for (const l of handleLines.value) {
    ctx.beginPath(); ctx.moveTo(l.ax, l.ay); ctx.lineTo(l.bx, l.by); ctx.stroke()
  }
  ctx.globalAlpha = 1

  // Control point squares
  ctx.fillStyle = lineColor.value
  const pSize = ps.value
  for (const pt of controlPoints.value) {
    ctx.fillRect(pt.x - pSize / 2, pt.y - pSize / 2, pSize, pSize)
  }

  // Coordinate labels (deduplicated by `labeledPoints`)
  ctx.font         = `${fs.value}px ${labelFont.value}, monospace`
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle    = lineColor.value
  for (const pt of labeledPoints.value) {
    ctx.fillText(`${fmt(pt.x)} : ${fmt(pt.y)}`, pt.x + labelGap.value, pt.y - labelGap.value)
  }

  ctx.restore()
}

// Modal's "Export" button calls this — drives the encoder via useVideoExporter.
async function runExport() {
  if (exp.isExporting) return
  exp.errorMsg    = null
  exp.progress    = 0
  exp.isExporting = true

  const W = exp.dimensions.w
  const H = exp.dimensions.h
  const fps          = exp.fps
  const bitrate      = exp.bitrate
  const startT       = exp.startTime
  const clipSec      = exp.clipDuration
  const savedTime    = currentTime.value

  try {
    const blob = await encodeMp4({
      width: W, height: H, fps, bitrate,
      durationSec: clipSec,
      drawFrame: (ctx, t01) => {
        // Drive scene reactivity by setting the playhead. Computeds
        // (liveDeformedSegments, controlPoints, etc.) re-evaluate
        // synchronously on next read inside drawSceneToCanvas.
        currentTime.value = startT + t01 * clipSec
        drawSceneToCanvas(ctx, W, H)
      },
      onProgress: (pct) => { exp.progress = pct },
    })

    downloadBlob(blob, `bezier_scene_${W}x${H}_${fps}fps.mp4`)
    showToast('Scene exported', 'success')
    exp.close()
  } catch (err) {
    exp.errorMsg = err.message || 'Export failed.'
    showToast(exp.errorMsg, 'error')
  } finally {
    currentTime.value = savedTime
    exp.isExporting   = false
    exp.progress      = 0
  }
}
</script>

<style>
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

html, body { width: 100%; height: 100%; overflow: hidden; }

body {
  font-family: system-ui, -apple-system, sans-serif;
  background: #f5f5f5;
  color: #111;
}

.bezier-app {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
}

/* ── Viewer ──────────────────────────────────────────── */
.viewer {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}

/* ── Toolbar ─────────────────────────────────────────── */
.bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 20px;
  background: #111;
  color: #ccc;
}
.btn-back {
  background: none;
  border: 1px solid #333;
  color: #aaa;
  padding: 5px 12px;
  border-radius: 5px;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.15s;
}
.btn-back:hover { border-color: #666; color: #eee; }

.fname {
  flex: 1;
  font-size: 13px;
  color: #666;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.bar-right {
  display: flex;
  align-items: center;
  gap: 14px;
}
.bar-group {
  display: flex;
  align-items: center;
  gap: 14px;
}
.bar-divider {
  width: 1px;
  height: 24px;
  background: #2a2a2a;
}

/* Export popup */
.export-pop-wrap { position: relative; }
.export-trigger { min-width: 96px; }

.export-pop {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  background: #161616;
  border: 1px solid #2a2a2a;
  border-radius: 8px;
  padding: 12px;
  min-width: 240px;
  box-shadow: 0 12px 32px rgba(0,0,0,0.4);
  z-index: 50;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.pop-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.pop-label {
  font-size: 11px;
  color: #777;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  width: 64px;
}
.pop-sel { flex: 1; }
.pop-actions {
  display: flex;
  gap: 6px;
}
.pop-actions .btn-ex { flex: 1; }
.pop-divider {
  height: 1px;
  background: #2a2a2a;
  margin: 4px 0;
}
.pop-video {
  width: 100%;
  margin-top: 4px;
  padding: 8px 14px;
}

.pop-enter-active, .pop-leave-active {
  transition: opacity 0.15s, transform 0.15s;
}
.pop-enter-from, .pop-leave-to {
  opacity: 0;
  transform: translateY(-4px) scale(0.98);
  transform-origin: top right;
}


.color-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}
.label-txt { font-size: 12px; color: #888; }
.color-preview {
  width: 22px;
  height: 22px;
  border-radius: 4px;
  border: 1px solid #444;
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.1s;
}
.color-preview:hover { transform: scale(1.1); }
.hex-input {
  width: 76px;
  background: #1e1e1e;
  color: #ccc;
  border: 1px solid #333;
  border-radius: 5px;
  padding: 4px 8px;
  font-size: 12px;
  font-family: 'Courier New', monospace;
  outline: none;
  transition: border-color 0.15s;
}
.hex-input:focus { border-color: #6C5CE7; }

.font-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}
.font-name {
  font-size: 13px;
  color: #aaa;
  max-width: 120px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.font-pick-btn {
  background: #1e1e1e;
  color: #ccc;
  border: 1px solid #444;
  border-radius: 5px;
  padding: 4px 10px;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.font-pick-btn:hover { background: #2a2a2a; color: white; }

.size-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}
.size-input {
  width: 52px;
  background: #1e1e1e;
  color: #ccc;
  border: 1px solid #333;
  border-radius: 5px;
  padding: 4px 8px;
  font-size: 13px;
  text-align: center;
  outline: none;
  transition: border-color 0.15s;
  -moz-appearance: textfield;
}
.size-input:focus { border-color: #6C5CE7; }
.size-input::-webkit-inner-spin-button,
.size-input::-webkit-outer-spin-button { opacity: 0.4; }

.export-group {
  display: flex;
  align-items: center;
  gap: 6px;
}
.sel {
  background: #1e1e1e;
  color: #ccc;
  border: 1px solid #333;
  border-radius: 5px;
  padding: 5px 8px;
  font-size: 13px;
  cursor: pointer;
}
.btn-ex {
  background: #1e1e1e;
  color: #ccc;
  border: 1px solid #333;
  border-radius: 5px;
  padding: 5px 14px;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s;
}
.btn-ex:hover { background: #2a2a2a; }
.btn-ex.primary {
  background: #6C5CE7;
  color: white;
  border-color: #6C5CE7;
}
.btn-ex.primary:hover { background: #5a4de0; }

/* ── Stage ───────────────────────────────────────────── */
.stage {
  flex: 1;
  overflow: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px;
  background: #F8F8F8;
  /* No padding-right transition — the inspector itself slides in via a
   * GPU-friendly transform; the layout shift here happens instantly. This
   * avoids a 220 ms ResizeObserver storm that re-rasterizes the SVG every
   * frame and can leave a stale compositing layer behind. */
  transition: box-shadow 0.2s;
  position: relative;
}
.stage.editing {
  box-shadow: inset 0 0 0 2px #6C5CE7;
}
/* Inspector overlay pushes the frame to the left so the scene stays fully visible */
.stage.with-inspector {
  padding-right: 328px;   /* 280 (inspector) + 48 (gap) */
}

/* Scene frame — visualizes the export crop area.
 * Box-shadow intentionally omitted: it's a known compositing-layer-promotion
 * trigger in Chrome, and the 1px border already delineates the frame. */
.scene-frame {
  border: 1px solid #d0d0d0;
  transition: background 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  flex-shrink: 0;
}
.scene-badge {
  position: absolute;
  top: 16px;
  left: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(8px);
  color: #c4b5fd;
  font-size: 12px;
  font-family: 'Courier New', monospace;
  letter-spacing: 0.04em;
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid rgba(108, 92, 231, 0.5);
  z-index: 5;
  user-select: none;
}
.scene-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #6C5CE7;
  animation: pulse 1.6s ease-in-out infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50%       { opacity: 0.4; transform: scale(0.7); }
}
.viz {
  width: 100%;
  height: 100%;
  display: block;
}

/* ── Utility ─────────────────────────────────────────── */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

/* ── Video button & duration ─────────────────────────── */
.btn-ex.video {
  background: #1a1a2e;
  color: #a78bfa;
  border-color: #4c3a8a;
  min-width: 72px;
  transition: background 0.15s, opacity 0.15s;
}
.btn-ex.video:hover:not(:disabled) { background: #2d1b69; color: #c4b5fd; }
.btn-ex.video:disabled { opacity: 0.6; cursor: default; }
.dur-wrap {
  display: flex;
  align-items: center;
  gap: 4px;
}


/* ── Fade transition ─────────────────────────────────── */
.fade-enter-active, .fade-leave-active { transition: opacity 0.2s; }
.fade-enter-from, .fade-leave-to       { opacity: 0; }

/* ── Editable squares (scene mode) ───────────────────── */
rect.editable {
  cursor: grab;
  transition: opacity 0.1s;
}
rect.editable:hover  { opacity: 0.7; }
rect.editable:active { cursor: grabbing; }

/* ── Timeline ────────────────────────────────────────── */
.timeline {
  flex-shrink: 0;
  background: #0d0d0d;
  border-top: 1px solid #2a2a2a;
  color: #ccc;
  font-size: 12px;
  user-select: none;
}
.tl-transport {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 16px;
  border-bottom: 1px solid #1a1a1a;
}
.tl-btn {
  background: #1e1e1e;
  border: 1px solid #333;
  color: #ccc;
  padding: 5px 12px;
  border-radius: 5px;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}
.tl-btn:hover:not(:disabled) { background: #2a2a2a; border-color: #555; }
.tl-btn:disabled { opacity: 0.4; cursor: default; }
.tl-btn.primary { background: #6C5CE7; color: white; border-color: #6C5CE7; }
.tl-btn.primary:hover { background: #5a4de0; }
.tl-btn.danger:not(:disabled):hover { background: #3a1a1a; border-color: #ef4444; color: #ef4444; }
.tl-btn.ghost { background: transparent; }
.tl-time {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  color: #888;
  min-width: 120px;
}
.tl-spacer { flex: 1; }
.tl-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #888;
}

.tl-ruler {
  position: relative;
  height: 26px;
  margin: 6px 16px 0;
  border-bottom: 1px solid #1f1f1f;
  cursor: pointer;
  user-select: none;
}
.tl-tick {
  position: absolute;
  bottom: 0;
  width: 1px;
  background: #2a2a2a;
  height: 6px;
  transform: translateX(-0.5px);
}
.tl-tick.major {
  height: 12px;
  background: #444;
}
.tl-tick-label {
  position: absolute;
  top: -16px;
  left: 0;
  transform: translateX(-50%);
  font-size: 10px;
  font-family: 'Courier New', monospace;
  color: #666;
  white-space: nowrap;
}

.tl-tracks {
  padding: 8px 16px;
}
.tl-track {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 4px 0;
}
.tl-track-name {
  width: 64px;
  background: none;
  border: none;
  padding: 0;
  text-align: left;
  font-size: 11px;
  color: #888;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  cursor: pointer;
  font-family: inherit;
  transition: color 0.15s;
}
.tl-track-name:hover { color: #ccc; }
.tl-track.active .tl-track-name { color: #fff; }
.tl-track.active .tl-row { box-shadow: inset 0 0 0 1px #6C5CE7; }

.tl-track-add {
  background: transparent;
  border: 1px solid #333;
  color: #666;
  width: 22px;
  height: 22px;
  border-radius: 4px;
  font-size: 14px;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s, background 0.15s;
  flex-shrink: 0;
}
.tl-track-add:hover { color: #fff; border-color: #6C5CE7; background: #2a1f5a; }

.tl-empty {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: 11px;
  color: #555;
  pointer-events: none;
  font-style: italic;
}
.tl-row {
  flex: 1;
  height: 22px;
  background: #1a1a1a;
  border-radius: 4px;
  position: relative;
  cursor: pointer;
}
.tl-playhead {
  position: absolute;
  top: -2px; bottom: -2px;
  width: 1.5px;
  background: #fff;
  pointer-events: none;
  transform: translateX(-0.5px);
  z-index: 2;
}
.tl-kf {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  background: #6C5CE7;
  border: 1.5px solid #fff;
  transform: translate(-50%, -50%) rotate(45deg);
  cursor: pointer;
  z-index: 3;
  transition: transform 0.1s;
}
.tl-kf:hover { transform: translate(-50%, -50%) rotate(45deg) scale(1.2); }

/* While being dragged */
.tl-kf.dragging {
  transform: translate(-50%, -50%) rotate(45deg) scale(1.4);
  box-shadow: 0 0 0 2px #6C5CE7, 0 4px 12px rgba(108, 92, 231, 0.5);
  z-index: 5;
  cursor: grabbing;
  transition: none;
}
.tl-kf.dragging.primary {
  background: #fff;
  border-color: #6C5CE7;
}

/* Snap guide line — appears when the dragged primary lands on a snap target */
.snap-guide {
  position: absolute;
  top: -6px; bottom: -6px;
  width: 1px;
  background: transparent;
  border-left: 1px dashed #6C5CE7;
  transform: translateX(-0.5px);
  pointer-events: none;
  z-index: 4;
}

/* Floating timecode tooltip above the primary dragged keyframe */
.drag-tooltip {
  position: absolute;
  top: -28px;
  background: #6C5CE7;
  color: #fff;
  padding: 3px 8px;
  border-radius: 4px;
  font-family: 'Courier New', monospace;
  font-size: 11px;
  letter-spacing: 0.04em;
  pointer-events: none;
  transform: translateX(-50%);
  z-index: 6;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
}
.tl-kf.selected {
  background: #fff;
  border-color: #6C5CE7;
}
.tl-kf.scale    { background: #10b981; }
.tl-kf.position { background: #f59e0b; }

.tl-hint {
  padding: 8px 16px 12px;
  font-size: 11px;
  color: #666;
  border-top: 1px solid #1a1a1a;
}
.tl-hint strong { color: #aaa; font-weight: 500; }

/* ── Stage wrapper + Inspector sidebar ───────────────── */
.stage-wrap {
  flex: 1;
  display: flex;
  position: relative;
  overflow: hidden;
}
.stage-wrap .stage { flex: 1; }

/* Inspector floats over the stage so the SVG never resizes when it appears.
 * Solid background — no backdrop-filter — to keep the SVG behind it crisp.
 */
.inspector {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 280px;
  background: #0d0d0d;
  border-left: 1px solid #2a2a2a;
  color: #ccc;
  display: flex;
  flex-direction: column;
  z-index: 6;
}
.insp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 16px;
  border-bottom: 1px solid #1f1f1f;
}
.insp-actions {
  display: flex;
  gap: 4px;
}
.insp-icon, .insp-close {
  background: transparent;
  border: none;
  color: #666;
  cursor: pointer;
  width: 24px;
  height: 24px;
  border-radius: 4px;
  font-size: 14px;
  line-height: 1;
  transition: background 0.15s, color 0.15s;
}
.insp-close { font-size: 22px; }
.insp-icon:hover, .insp-close:hover { background: #1f1f1f; color: #ccc; }

.insp-body {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.insp-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.insp-input-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.insp-label {
  font-size: 11px;
  color: #777;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.insp-hint {
  font-size: 12px;
  color: #888;
}
.insp-track {
  font-size: 11px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 4px;
  text-transform: capitalize;
  letter-spacing: 0.04em;
}
.insp-track.t-path     { background: #2a1f5a; color: #c4b5fd; }
.insp-track.t-scale    { background: #053b2c; color: #6ee7b7; }
.insp-track.t-position { background: #4a2c00; color: #fcd34d; }

.insp-input {
  flex: 1;
  background: #1e1e1e;
  color: #ccc;
  border: 1px solid #333;
  border-radius: 4px;
  padding: 6px 10px;
  font-size: 13px;
  font-family: 'Courier New', monospace;
  text-align: left;
  outline: none;
  transition: border-color 0.15s;
}
.insp-input:focus:not(:disabled) { border-color: #6C5CE7; }
.insp-input:disabled { opacity: 0.4; cursor: not-allowed; }
.insp-update {
  margin-top: 8px;
  width: 100%;
}

/* Shape morphing buttons */
/* Group selector strip */
.group-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.group-chip {
  background: #1e1e1e;
  border: 1px solid #333;
  color: #888;
  padding: 4px 10px;
  min-width: 30px;
  border-radius: 4px;
  font-size: 11px;
  font-family: 'Courier New', monospace;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}
.group-chip:hover { background: #2a2a2a; color: #ccc; }
.group-chip.active {
  background: #2a1f5a;
  border-color: #6C5CE7;
  color: #c4b5fd;
}

.shape-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

/* Curve slider */
.curve-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.curve-reset {
  background: transparent;
  border: 1px solid #333;
  color: #666;
  width: 22px;
  height: 22px;
  border-radius: 4px;
  font-size: 12px;
  cursor: pointer;
  transition: color 0.15s, border-color 0.15s, background 0.15s;
}
.curve-reset:hover { color: #c4b5fd; border-color: #6C5CE7; background: #2a1f5a; }
.curve-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 6px;
}
.curve-slider {
  flex: 1;
  -webkit-appearance: none;
  appearance: none;
  height: 4px;
  background: #2a2a2a;
  border-radius: 2px;
  outline: none;
  cursor: pointer;
}
.curve-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 14px;
  height: 14px;
  background: #6C5CE7;
  border-radius: 50%;
  cursor: pointer;
  border: 2px solid #161616;
  box-shadow: 0 0 0 1px #6C5CE7;
  transition: transform 0.1s;
}
.curve-slider::-webkit-slider-thumb:hover { transform: scale(1.15); }
.curve-slider::-moz-range-thumb {
  width: 14px;
  height: 14px;
  background: #6C5CE7;
  border-radius: 50%;
  cursor: pointer;
  border: 2px solid #161616;
  box-shadow: 0 0 0 1px #6C5CE7;
}
.curve-num {
  width: 56px;
  flex-shrink: 0;
  text-align: center;
}
.shape-btn {
  background: #1e1e1e;
  border: 1px solid #333;
  color: #aaa;
  padding: 10px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-family: inherit;
  letter-spacing: 0.04em;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  transition: background 0.15s, border-color 0.15s, color 0.15s, transform 0.1s;
}
.shape-btn:hover {
  background: #2a2a2a;
  border-color: #555;
  color: #ccc;
}
.shape-btn:active { transform: scale(0.97); }
.shape-btn.active {
  background: #2a1f5a;
  border-color: #6C5CE7;
  color: #c4b5fd;
}
.shape-glyph {
  font-size: 18px;
  line-height: 1;
}

.slide-right-enter-active, .slide-right-leave-active {
  transition: transform 0.2s ease, opacity 0.2s;
}
.slide-right-enter-from, .slide-right-leave-to {
  transform: translateX(100%);
  opacity: 0;
}

.slide-up-enter-active, .slide-up-leave-active { transition: max-height 0.25s, opacity 0.2s; overflow: hidden; }
.slide-up-enter-from, .slide-up-leave-to       { max-height: 0; opacity: 0; }
.slide-up-enter-to, .slide-up-leave-from       { max-height: 320px; opacity: 1; }
</style>
