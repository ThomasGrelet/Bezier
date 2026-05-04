import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

// Common preset dimensions. Includes one portrait preset (1080×1440 ≈ 3:4)
// alongside the standard landscape resolutions.
export const SIZE_PRESETS = [
  { id: '480p',     label: '480p · 854 × 480',       w: 854,  h: 480  },
  { id: '720p',     label: '720p · 1280 × 720',      w: 1280, h: 720  },
  { id: '1080p',    label: '1080p · 1920 × 1080',    w: 1920, h: 1080 },
  { id: '1080x1440',label: 'Portrait · 1080 × 1440', w: 1080, h: 1440 },
  { id: '1440p',    label: '1440p · 2560 × 1440',    w: 2560, h: 1440 },
  { id: '4K',       label: '4K · 3840 × 2160',       w: 3840, h: 2160 },
]

export const ASPECT_PRESETS = [
  { id: '16:9',  num: 16, den: 9  },
  { id: '9:16',  num: 9,  den: 16 },
  { id: '1:1',   num: 1,  den: 1  },
  { id: '4:3',   num: 4,  den: 3  },
  { id: '3:4',   num: 3,  den: 4  },
  { id: '21:9',  num: 21, den: 9  },
]

export const FPS_OPTIONS     = [24, 30, 60]
export const QUALITY_PRESETS = [
  { id: 'low',  label: 'Low  · 4 Mbps',  bitrate: 4_000_000  },
  { id: 'med',  label: 'Med  · 8 Mbps',  bitrate: 8_000_000  },
  { id: 'high', label: 'High · 12 Mbps', bitrate: 12_000_000 },
  { id: 'max',  label: 'Max  · 24 Mbps', bitrate: 24_000_000 },
]

const DEFAULT_PRESET = '1080p'

export const useExportStore = defineStore('export', () => {
  // Time range — both initialized from the active scene duration on open
  const startTime = ref(0)
  const endTime   = ref(10)

  // Size: either a preset id ('1080p', '1080x1440', …) or 'custom'
  const sizeMode = ref(DEFAULT_PRESET)
  const customW  = ref(1920)
  const customH  = ref(1080)
  const lockAspect = ref(true)   // when sizeMode==='custom': edits W/H together

  // Aspect ratio (independently selectable). 'custom' shows num/den inputs.
  const aspectMode = ref('16:9')
  const customAspectNum = ref(16)
  const customAspectDen = ref(9)

  // Encoder
  const fps     = ref(30)
  const quality = ref('high')

  // Runtime
  const isExporting = ref(false)
  const progress    = ref(0)        // 0..100
  const errorMsg    = ref(null)

  // Open-state for the modal lives here too (UI but coupled with these knobs)
  const isOpen = ref(false)

  // ── Derived ─────────────────────────────────────────────────────────
  const dimensions = computed(() => {
    if (sizeMode.value === 'custom') {
      return { w: Math.max(64, Math.min(7680, customW.value)),
               h: Math.max(64, Math.min(7680, customH.value)) }
    }
    const p = SIZE_PRESETS.find(p => p.id === sizeMode.value)
    return p ? { w: p.w, h: p.h } : { w: 1920, h: 1080 }
  })

  const bitrate = computed(() =>
    QUALITY_PRESETS.find(q => q.id === quality.value)?.bitrate ?? 12_000_000
  )

  const clipDuration = computed(() => Math.max(0, endTime.value - startTime.value))

  // ── Aspect ↔ Size interactions ─────────────────────────────────────
  // Apply a chosen size preset → update aspect to match if unambiguous.
  function setSize(id) {
    sizeMode.value = id
    if (id === 'custom') return
    const p = SIZE_PRESETS.find(p => p.id === id)
    if (!p) return
    customW.value = p.w
    customH.value = p.h
    // Auto-pick aspect that matches the preset (gcd-reduce)
    const g = gcd(p.w, p.h)
    const num = p.w / g, den = p.h / g
    const match = ASPECT_PRESETS.find(a => a.num === num && a.den === den)
    if (match)  aspectMode.value = match.id
    else      { aspectMode.value = 'custom'; customAspectNum.value = num; customAspectDen.value = den }
  }

  // Apply an aspect → keep the longer dimension, recompute the shorter.
  function setAspect(id) {
    aspectMode.value = id
    if (id === 'custom') return
    const a = ASPECT_PRESETS.find(a => a.id === id)
    if (!a) return
    const ratio = a.num / a.den
    const { w, h } = dimensions.value
    let nw = w, nh = h
    if (w >= h) {
      nh = Math.round(w / ratio)
    } else {
      nw = Math.round(h * ratio)
    }
    customW.value = nw
    customH.value = nh
    sizeMode.value = 'custom'        // values may not match any preset anymore
  }

  function setCustomW(v) {
    customW.value = Math.max(64, Math.min(7680, Math.round(Number(v) || 0)))
    if (sizeMode.value !== 'custom') sizeMode.value = 'custom'
    if (lockAspect.value) {
      const ratio = aspectRatioValue()
      if (ratio > 0) customH.value = Math.round(customW.value / ratio)
    }
  }
  function setCustomH(v) {
    customH.value = Math.max(64, Math.min(7680, Math.round(Number(v) || 0)))
    if (sizeMode.value !== 'custom') sizeMode.value = 'custom'
    if (lockAspect.value) {
      const ratio = aspectRatioValue()
      if (ratio > 0) customW.value = Math.round(customH.value * ratio)
    }
  }

  function aspectRatioValue() {
    if (aspectMode.value === 'custom') {
      return (customAspectNum.value || 1) / (customAspectDen.value || 1)
    }
    const a = ASPECT_PRESETS.find(a => a.id === aspectMode.value)
    return a ? a.num / a.den : 16 / 9
  }

  // ── Modal lifecycle ────────────────────────────────────────────────
  function open(sceneDuration) {
    startTime.value = 0
    endTime.value   = sceneDuration
    progress.value  = 0
    errorMsg.value  = null
    isExporting.value = false
    isOpen.value = true
  }

  function close() { isOpen.value = false }

  function reset(sceneDuration) {
    startTime.value = 0
    endTime.value   = sceneDuration
    sizeMode.value  = DEFAULT_PRESET
    setSize(DEFAULT_PRESET)
    aspectMode.value = '16:9'
    fps.value = 30
    quality.value = 'high'
    progress.value = 0
    errorMsg.value = null
    isExporting.value = false
  }

  return {
    // refs
    startTime, endTime,
    sizeMode, customW, customH, lockAspect,
    aspectMode, customAspectNum, customAspectDen,
    fps, quality,
    isExporting, progress, errorMsg,
    isOpen,
    // computed
    dimensions, bitrate, clipDuration,
    // actions
    setSize, setAspect, setCustomW, setCustomH, aspectRatioValue,
    open, close, reset,
  }
})

function gcd(a, b) { return b === 0 ? a : gcd(b, a % b) }
