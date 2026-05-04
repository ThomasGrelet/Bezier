import { deepClone } from './deepClone.js'
import { computeSegmentsBounds, shapePointFn } from './svgGeometry.js'

/**
 * Reshape only segments[from..to] (inclusive), using ONLY that range's
 * bounds. Everything outside the range is untouched. The target segments
 * are mutated in place.
 *
 * Topology is preserved: same segment count/types/order, so the existing
 * per-index lerp engine (interp.js) interpolates morph animation cleanly.
 */
export function reshapeSegmentRange(targetSegs, originalSegs, from, to, shape) {
  if (shape === 'original' || !shape) {
    for (let i = from; i <= to; i++) targetSegs[i] = deepClone(originalSegs[i])
    return
  }
  const slice  = originalSegs.slice(from, to + 1)
  const bounds = computeSegmentsBounds(slice)
  if (bounds.w <= 0 || bounds.h <= 0) return
  const ptFn = shapePointFn(shape, bounds)
  if (!ptFn) return

  // Anchor segments within this range only (M/L/C/Q/A — not Z, which closes back to M)
  const anchorIdx = []
  for (let i = from; i <= to; i++) {
    const t = originalSegs[i].type
    if (t === 'M' || t === 'L' || t === 'C' || t === 'Q' || t === 'A') anchorIdx.push(i)
  }
  const N = anchorIdx.length
  if (N === 0) return

  // Replace each segment in the range with a fresh clone first (preserves type)
  for (let i = from; i <= to; i++) targetSegs[i] = deepClone(originalSegs[i])

  // Pass 1 — distribute anchors around the target perimeter
  for (let i = 0; i < N; i++) {
    const seg = targetSegs[anchorIdx[i]]
    const p   = ptFn(i / N)
    if (seg.type === 'M') { seg.x = p.x; seg.y = p.y }
    else                  { seg.x2 = p.x; seg.y2 = p.y }
  }

  // Pass 2 — patch x1/y1 (segment start) and rebuild control points
  let mX = 0, mY = 0
  for (let i = from; i <= to; i++) {
    const s = targetSegs[i]
    if (s.type === 'M') { mX = s.x; mY = s.y; continue }

    if (s.type === 'Z') {
      const prev = targetSegs[i - 1]
      const sx = prev?.type === 'M' ? prev.x : prev?.x2 ?? 0
      const sy = prev?.type === 'M' ? prev.y : prev?.y2 ?? 0
      s.x1 = sx; s.y1 = sy
      s.x2 = mX; s.y2 = mY
      continue
    }

    const prev = targetSegs[i - 1]
    const sx = prev?.type === 'M' ? prev.x : prev?.x2 ?? 0
    const sy = prev?.type === 'M' ? prev.y : prev?.y2 ?? 0
    s.x1 = sx; s.y1 = sy

    if (s.type === 'C') {
      s.cp1x = sx + (s.x2 - sx) * 0.333
      s.cp1y = sy + (s.y2 - sy) * 0.333
      s.cp2x = sx + (s.x2 - sx) * 0.667
      s.cp2y = sy + (s.y2 - sy) * 0.667
    } else if (s.type === 'Q') {
      s.cpx = (sx + s.x2) / 2
      s.cpy = (sy + s.y2) / 2
    }
  }
}
