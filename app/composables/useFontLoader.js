// Loads a user-uploaded font file (.ttf/.otf/.woff/.woff2) into the browser
// via the FontFace API and persists a base64 @font-face block on the style
// store so SVG/PNG/MP4 exports embed the font.
//
// Dependency-injected: caller passes the style store explicitly so this
// composable has no implicit cross-module wiring.
export function useFontLoader(style) {
  function onFontChange(e) {
    const file = e.target.files[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = async (ev) => {
      const dataUrl  = ev.target.result
      const fontName = file.name.replace(/\.[^.]+$/, '')

      // Live preview path: register with the document so the canvas
      // and SVG text nodes render with the new face immediately.
      const face = new FontFace(fontName, `url(${dataUrl})`)
      await face.load()
      document.fonts.add(face)

      // Export path: keep the base64 + correct format() string so we can
      // splice an @font-face stylesheet into the cloned SVG on export.
      const base64  = dataUrl.split(',')[1]
      const ext     = file.name.split('.').pop().toLowerCase()
      const mimeMap = { ttf: 'truetype', otf: 'opentype', woff: 'woff', woff2: 'woff2' }
      const format  = mimeMap[ext] || 'truetype'

      // Pinia setup-stores expose state auto-unwrapped on the store proxy —
      // assign directly without `.value` (else we'd be writing to a string primitive).
      style.fontFaceCSS = `@font-face{font-family:'${fontName}';src:url('data:font/${ext};base64,${base64}') format('${format}');}`
      style.labelFont   = fontName
      style.fontLoaded  = true
    }
    reader.readAsDataURL(file)
  }

  return { onFontChange }
}
