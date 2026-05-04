// Per-segment lerp engine + scene sampling helpers.
// `easingFn` is passed in from the consumer so this stays pure.

// Linearly interpolate every numeric field of every segment, index by index.
// Topology MUST match between a and b (same length, same types, same order).
export function lerpSegments(a, b, t) {
  return a.map((seg, i) => {
    const out = { type: seg.type }
    const other = b[i] || seg
    for (const k of Object.keys(seg)) {
      if (k === 'type') continue
      const va = seg[k], vb = other[k]
      out[k] = (typeof va === 'number' && typeof vb === 'number')
        ? va + (vb - va) * t
        : va
    }
    return out
  })
}

// Sample the surrounding path keyframes at `time`. Returns the interpolated
// segments array (always same topology as the keyframes' segments).
export function sampleSegments(time, kfs, easingFn) {
  if (kfs.length === 0) return null
  const sorted = [...kfs].sort((a, b) => a.time - b.time)
  if (time <= sorted[0].time)                       return sorted[0].segments
  if (time >= sorted[sorted.length - 1].time)       return sorted[sorted.length - 1].segments
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i], b = sorted[i + 1]
    if (time >= a.time && time < b.time) {
      const local = (time - a.time) / (b.time - a.time)
      const eased = easingFn ? easingFn(local) : local
      return lerpSegments(a.segments, b.segments, eased)
    }
  }
  return sorted[sorted.length - 1].segments
}

// Same idea for scalar / {x,y} keyframes (scale + position tracks).
export function sampleScalar(time, kfs, fallback, easingFn) {
  if (kfs.length === 0) return fallback
  const sorted = [...kfs].sort((a, b) => a.time - b.time)
  if (time <= sorted[0].time)                 return sorted[0].value
  if (time >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1].value
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i], b = sorted[i + 1]
    if (time >= a.time && time < b.time) {
      const local = (time - a.time) / (b.time - a.time)
      const eased = easingFn ? easingFn(local) : local
      if (typeof a.value === 'number') return a.value + (b.value - a.value) * eased
      return {
        x: a.value.x + (b.value.x - a.value.x) * eased,
        y: a.value.y + (b.value.y - a.value.y) * eased,
      }
    }
  }
  return sorted[sorted.length - 1].value
}

// Element-wise lerp of per-keyframe tracer arrays (one number per shape group).
// Returns a flat array of length `groupCount`, treating missing entries as 0.
export function sampleTracers(time, kfs, groupCount, easingFn) {
  if (!kfs || kfs.length === 0) return new Array(groupCount).fill(0)
  const sorted = [...kfs].sort((a, b) => a.time - b.time)
  const at = (kf) => {
    const arr = Array.isArray(kf.tracers) ? kf.tracers : []
    const out = new Array(groupCount)
    for (let i = 0; i < groupCount; i++) out[i] = arr[i] || 0
    return out
  }
  if (time <= sorted[0].time)                       return at(sorted[0])
  if (time >= sorted[sorted.length - 1].time)       return at(sorted[sorted.length - 1])
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i], b = sorted[i + 1]
    if (time >= a.time && time < b.time) {
      const local = (time - a.time) / (b.time - a.time)
      const eased = easingFn ? easingFn(local) : local
      const ta = at(a), tb = at(b)
      const out = new Array(groupCount)
      for (let i2 = 0; i2 < groupCount; i2++) out[i2] = ta[i2] + (tb[i2] - ta[i2]) * eased
      return out
    }
  }
  return at(sorted[sorted.length - 1])
}

// Ease-in-out used by the video camera animation (independent of EASINGS — kept
// here so the export module doesn't reach into the easing utility).
export const eio   = (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t
export const phase = (t, s, e) => {
  const k = Math.max(0, Math.min(1, (t - s) / (e - s)))
  return eio(k)
}
