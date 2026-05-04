import { defineStore } from 'pinia'
import { ref } from 'vue'

// Visual styling that affects every renderer (preview, exports, video):
// the user's chosen colors, font, and label size.
//
// Just raw user-controlled values + a hex-input action. Size computeds
// (ps, fs, labelGap, strokeW) live next to maxDim where they're consumed —
// the store stays narrow.
export const useStyleStore = defineStore('style', () => {
  const lineColor   = ref('#6C5CE7')
  const bgColor     = ref('#ffffff')
  const labelFont   = ref('Courier New')
  const fontSizePt  = ref(12)
  const fontLoaded  = ref(false)
  const fontFaceCSS = ref('')        // base64 @font-face block embedded in exports

  // Hex input handler shared by Line + BG color pickers.
  // `target` ∈ {'line', 'bg'}. Returns true on accepted input, false otherwise.
  function setHex(target, raw) {
    let v = String(raw ?? '').trim()
    if (!v.startsWith('#')) v = '#' + v
    if (!/^#[0-9a-fA-F]{6}$/.test(v)) return false
    if (target === 'line') lineColor.value = v
    else                   bgColor.value   = v
    return true
  }

  return {
    lineColor, bgColor, labelFont, fontSizePt, fontLoaded, fontFaceCSS,
    setHex,
  }
})
