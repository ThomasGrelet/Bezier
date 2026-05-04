import { EASINGS } from './easing.js'

// SVG path string plotting the easing curve in a 100×100 box (Y inverted).
// Used by the easing picker for live curve previews + animateMotion.
export function easingCurvePath(fn, samples = 48) {
  let d = `M 0 ${(100 - fn(0) * 100).toFixed(2)} `
  for (let i = 1; i <= samples; i++) {
    const t = i / samples
    const y = 100 - fn(t) * 100
    d += `L ${(t * 100).toFixed(2)} ${y.toFixed(2)} `
  }
  return d
}

// Pre-computed: name → `d` string. Cheap, immutable.
export const EASING_CURVES = Object.fromEntries(
  Object.entries(EASINGS).map(([name, fn]) => [name, easingCurvePath(fn)])
)
