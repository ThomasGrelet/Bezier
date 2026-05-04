<template>
  <Teleport to="body">
    <transition name="fade">
      <div v-if="exp.isOpen" class="export-backdrop" @click="onBackdrop" />
    </transition>
    <transition name="pop-center">
      <div
        v-if="exp.isOpen"
        ref="modalRef"
        class="export-modal centered"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exp-title"
        @click.stop
        @keydown="onKeydown"
        tabindex="-1"
      >
        <header class="exp-header">
          <span id="exp-title" class="exp-title">Export scene</span>
          <button
            class="exp-close"
            @click="exp.close()"
            :disabled="exp.isExporting"
            aria-label="Close"
          >×</button>
        </header>

        <!-- Time range -->
        <section class="exp-section">
          <span class="exp-label">Time range</span>
          <div class="exp-row">
            <input
              type="number" class="exp-num"
              :value="exp.startTime.toFixed(2)"
              :min="0" :max="sceneDuration" step="0.1"
              :disabled="exp.isExporting"
              @change="onStart($event.target.value)"
            />
            <span class="exp-arrow">→</span>
            <input
              type="number" class="exp-num"
              :value="exp.endTime.toFixed(2)"
              :min="0" :max="sceneDuration" step="0.1"
              :disabled="exp.isExporting"
              @change="onEnd($event.target.value)"
            />
            <span class="exp-spacer"></span>
            <span class="exp-readout">Duration {{ exp.clipDuration.toFixed(2) }} s</span>
          </div>
          <p v-if="rangeError" class="exp-warn">{{ rangeError }}</p>
        </section>

        <!-- Size -->
        <section class="exp-section">
          <span class="exp-label">Size</span>
          <div class="exp-row">
            <select
              class="exp-sel"
              :value="exp.sizeMode"
              :disabled="exp.isExporting"
              @change="exp.setSize($event.target.value)"
            >
              <option v-for="p in SIZE_PRESETS" :key="p.id" :value="p.id">{{ p.label }}</option>
              <option value="custom">Custom…</option>
            </select>
            <span class="exp-readout">{{ exp.dimensions.w }} × {{ exp.dimensions.h }} px</span>
          </div>
          <div v-if="exp.sizeMode === 'custom'" class="exp-row exp-row-indent">
            <input
              type="number" class="exp-num"
              :value="exp.customW" min="64" max="7680" step="1"
              :disabled="exp.isExporting"
              @change="exp.setCustomW($event.target.value)"
            />
            <span class="exp-x">×</span>
            <input
              type="number" class="exp-num"
              :value="exp.customH" min="64" max="7680" step="1"
              :disabled="exp.isExporting"
              @change="exp.setCustomH($event.target.value)"
            />
            <button
              class="exp-lock"
              :class="{ active: exp.lockAspect }"
              @click="exp.lockAspect = !exp.lockAspect"
              :disabled="exp.isExporting"
              :title="exp.lockAspect ? 'Aspect ratio locked' : 'Aspect ratio unlocked'"
            >{{ exp.lockAspect ? '🔒' : '🔓' }}</button>
          </div>
        </section>

        <!-- Aspect ratio -->
        <section class="exp-section">
          <span class="exp-label">Aspect</span>
          <div class="exp-row">
            <select
              class="exp-sel"
              :value="exp.aspectMode"
              :disabled="exp.isExporting"
              @change="exp.setAspect($event.target.value)"
            >
              <option v-for="a in ASPECT_PRESETS" :key="a.id" :value="a.id">{{ a.id }}</option>
              <option value="custom">Custom…</option>
            </select>
          </div>
          <div v-if="exp.aspectMode === 'custom'" class="exp-row exp-row-indent">
            <input
              type="number" class="exp-num"
              :value="exp.customAspectNum" min="1" step="1"
              :disabled="exp.isExporting"
              @change="exp.customAspectNum = Math.max(1, Number($event.target.value) || 1)"
            />
            <span class="exp-x">:</span>
            <input
              type="number" class="exp-num"
              :value="exp.customAspectDen" min="1" step="1"
              :disabled="exp.isExporting"
              @change="exp.customAspectDen = Math.max(1, Number($event.target.value) || 1)"
            />
          </div>
        </section>

        <!-- Framerate + Quality -->
        <section class="exp-section exp-section-row">
          <div class="exp-half">
            <span class="exp-label">Framerate</span>
            <select class="exp-sel" v-model.number="exp.fps" :disabled="exp.isExporting">
              <option v-for="f in FPS_OPTIONS" :key="f" :value="f">{{ f }} fps</option>
            </select>
          </div>
          <div class="exp-half">
            <span class="exp-label">Quality</span>
            <select class="exp-sel" v-model="exp.quality" :disabled="exp.isExporting">
              <option v-for="q in QUALITY_PRESETS" :key="q.id" :value="q.id">{{ q.label }}</option>
            </select>
          </div>
        </section>

        <!-- Format (read-only — H.264 only for now) -->
        <section class="exp-section">
          <span class="exp-label">Format</span>
          <span class="exp-format">MP4 · H.264 High Profile</span>
        </section>

        <!-- Error / progress -->
        <div v-if="exp.errorMsg" class="exp-error">{{ exp.errorMsg }}</div>
        <div v-if="exp.isExporting" class="exp-progress">
          <div class="exp-progress-label">Encoding · {{ exp.progress }}%</div>
          <div class="exp-progress-bar"><div class="exp-progress-fill" :style="{ width: exp.progress + '%' }" /></div>
        </div>

        <!-- Footer -->
        <footer class="exp-footer">
          <button class="exp-btn ghost" @click="exp.close()" :disabled="exp.isExporting">Cancel</button>
          <button class="exp-btn primary" @click="$emit('export')" :disabled="exp.isExporting || !!rangeError">
            {{ exp.isExporting ? 'Encoding…' : '▶ Export' }}
          </button>
        </footer>
      </div>
    </transition>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { useExportStore, SIZE_PRESETS, ASPECT_PRESETS, FPS_OPTIONS, QUALITY_PRESETS } from '@/stores/useExportStore.js'

const props = defineProps({
  sceneDuration: { type: Number, required: true },
})
const emit = defineEmits(['export'])

const exp = useExportStore()
const modalRef = ref(null)

// Range validation
const rangeError = computed(() => {
  if (exp.startTime < 0)                      return 'Start time cannot be negative.'
  if (exp.endTime > props.sceneDuration)      return `End time exceeds scene duration (${props.sceneDuration.toFixed(2)} s).`
  if (exp.startTime >= exp.endTime)           return 'Start must be before end.'
  return null
})

function onStart(v) {
  const n = Math.max(0, Math.min(props.sceneDuration, Number(v) || 0))
  exp.startTime = n
  if (exp.endTime <= n) exp.endTime = Math.min(props.sceneDuration, n + 0.1)
}
function onEnd(v) {
  const n = Math.max(0, Math.min(props.sceneDuration, Number(v) || 0))
  exp.endTime = n
  if (exp.startTime >= n) exp.startTime = Math.max(0, n - 0.1)
}

function onBackdrop() {
  if (!exp.isExporting) exp.close()
}

function onKeydown(e) {
  if (e.key === 'Escape' && !exp.isExporting) {
    e.preventDefault()
    exp.close()
  }
}

// Focus the modal when it opens (basic focus-trap entry)
watch(() => exp.isOpen, async (open) => {
  if (open) {
    await nextTick()
    modalRef.value?.focus()
  }
})
</script>

<style scoped>
.export-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(4px);
  z-index: 999;
}
.export-modal {
  background: #161616;
  border: 1px solid #2a2a2a;
  border-radius: 10px;
  padding: 20px 22px;
  width: 460px;
  max-width: calc(100vw - 32px);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
  display: flex;
  flex-direction: column;
  gap: 14px;
  outline: none;
}
.export-modal.centered {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 1000;
}

.exp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.exp-title {
  font-size: 12px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #888;
  font-weight: 500;
}
.exp-close {
  background: transparent;
  border: none;
  color: #666;
  font-size: 22px;
  width: 26px; height: 26px;
  border-radius: 4px;
  cursor: pointer;
  line-height: 1;
  transition: background 0.15s, color 0.15s;
}
.exp-close:hover:not(:disabled) { background: #1f1f1f; color: #ccc; }
.exp-close:disabled { opacity: 0.4; cursor: not-allowed; }

.exp-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.exp-section-row {
  flex-direction: row;
  gap: 16px;
}
.exp-half { flex: 1; display: flex; flex-direction: column; gap: 8px; }

.exp-label {
  font-size: 11px;
  color: #777;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.exp-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.exp-row-indent { padding-left: 12px; }
.exp-arrow { color: #555; font-family: 'Courier New', monospace; }
.exp-x     { color: #555; font-family: 'Courier New', monospace; padding: 0 2px; }
.exp-spacer { flex: 1; }
.exp-readout {
  font-size: 12px;
  color: #888;
  font-family: 'Courier New', monospace;
  text-align: right;
}

.exp-num, .exp-sel {
  background: #1e1e1e;
  color: #ccc;
  border: 1px solid #333;
  border-radius: 5px;
  padding: 6px 10px;
  font-size: 12px;
  font-family: 'Courier New', monospace;
  outline: none;
  transition: border-color 0.15s;
}
.exp-num { width: 88px; text-align: center; }
.exp-sel { flex: 1; cursor: pointer; }
.exp-num:focus, .exp-sel:focus { border-color: #6C5CE7; }
.exp-num:disabled, .exp-sel:disabled { opacity: 0.5; cursor: not-allowed; }

.exp-lock {
  background: #1e1e1e;
  border: 1px solid #333;
  color: #777;
  width: 28px; height: 28px;
  border-radius: 5px;
  cursor: pointer;
  font-size: 12px;
  transition: background 0.15s, color 0.15s;
}
.exp-lock:hover:not(:disabled) { background: #2a2a2a; color: #ccc; }
.exp-lock.active { background: #2a1f5a; border-color: #6C5CE7; color: #c4b5fd; }

.exp-format {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  color: #aaa;
}

.exp-warn {
  font-size: 11px;
  color: #fbbf24;
  font-family: 'Courier New', monospace;
  margin: 4px 0 0;
}
.exp-error {
  background: #3a1a1a;
  border: 1px solid #ef4444;
  color: #fca5a5;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 12px;
}

.exp-progress { display: flex; flex-direction: column; gap: 6px; }
.exp-progress-label {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  color: #c4b5fd;
}
.exp-progress-bar { height: 4px; background: #2a2a2a; border-radius: 2px; overflow: hidden; }
.exp-progress-fill { height: 100%; background: #6C5CE7; transition: width 0.1s linear; }

.exp-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}
.exp-btn {
  background: #1e1e1e;
  border: 1px solid #333;
  color: #ccc;
  padding: 7px 18px;
  border-radius: 5px;
  font-size: 12px;
  font-family: inherit;
  cursor: pointer;
  letter-spacing: 0.04em;
  transition: background 0.15s, border-color 0.15s;
}
.exp-btn:hover:not(:disabled) { background: #2a2a2a; border-color: #555; }
.exp-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.exp-btn.ghost {}
.exp-btn.primary {
  background: #6C5CE7;
  color: white;
  border-color: #6C5CE7;
}
.exp-btn.primary:hover:not(:disabled) { background: #5a4de0; }

.fade-enter-active, .fade-leave-active { transition: opacity 0.18s ease; }
.fade-enter-from, .fade-leave-to       { opacity: 0; }
.pop-center-enter-active, .pop-center-leave-active {
  transition: opacity 0.18s ease, transform 0.18s ease;
}
.pop-center-enter-from, .pop-center-leave-to {
  opacity: 0;
  transform: translate(-50%, -50%) scale(0.96);
}
.pop-center-enter-to, .pop-center-leave-from {
  opacity: 1;
  transform: translate(-50%, -50%) scale(1);
}
</style>
