import { deepClone } from './deepClone.js'

// Maximum perpendicular bulge as a fraction of chord length when value=1.
// 0.25 chosen so the visible deformation at full slider is clear but not extreme.
const BULGE_SCALE = 0.25

/**
 * Bend bezier curves perpendicular to their chord by `tracers[group]`.
 *
 * For every C and Q segment whose group has a non-zero tracer value, push the
 * control point(s) along the chord's normal by `value * chordLength * 0.25`.
 * Anchors are never moved (so the shape's silhouette is preserved). L/M/A/Z
 * segments have no curvature to deform — they're left as-is.
 *
 * Pure: returns a fresh segments array, never mutates the input.
 *
 * @param {Array<Segment>}                 segments    flat segments array
 * @param {Array<number>}                  tracers     one value per shape group
 * @param {Array<{from:number,to:number}>} shapeGroups index ranges per group
 * @returns {Array<Segment>} deformed copy
 */
export function applyTracerVariation(segments, tracers, shapeGroups) {
  if (!tracers || !shapeGroups || shapeGroups.length === 0) return segments
  // Fast path — every group has zero tracer ⇒ identity.
  if (tracers.every(v => !v)) return segments

  const out = deepClone(segments)

  for (let g = 0; g < shapeGroups.length; g++) {
    const v = tracers[g] || 0
    if (v === 0) continue
    const { from, to } = shapeGroups[g]
    for (let i = from; i <= to; i++) {
      const s = out[i]
      if (s.type !== 'C' && s.type !== 'Q') continue
      const dx = s.x2 - s.x1
      const dy = s.y2 - s.y1
      const len = Math.hypot(dx, dy)
      if (len < 1e-6) continue
      // Perpendicular unit normal (rotate chord 90° CCW)
      const nx = -dy / len
      const ny =  dx / len
      const offset = v * len * BULGE_SCALE
      if (s.type === 'C') {
        s.cp1x += nx * offset; s.cp1y += ny * offset
        s.cp2x += nx * offset; s.cp2y += ny * offset
      } else {  // Q
        s.cpx += nx * offset; s.cpy += ny * offset
      }
    }
  }
  return out
}
