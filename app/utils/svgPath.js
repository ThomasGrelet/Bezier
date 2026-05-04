// Pure SVG path parsing + emission.
// Pure functions — no Vue, no DOM-state side effects.

/**
 * Parse an SVG `d` string into a flat array of segments.
 * Output topology is fixed; every supported command produces one entry:
 *   M  → { type: 'M', x, y }
 *   L  → { type: 'L', x1, y1, x2, y2 }   (also for H, V)
 *   C  → { type: 'C', x1, y1, cp1x, cp1y, cp2x, cp2y, x2, y2 }
 *   S  → expanded to a C with reflected previous control point
 *   Q  → { type: 'Q', x1, y1, cpx, cpy, x2, y2 }
 *   T  → expanded to a Q with reflected previous control point
 *   A  → { type: 'A', x1, y1, rx, ry, xrot, large, sweep, x2, y2 }
 *   Z  → { type: 'Z', x1, y1, x2, y2 }   (x2,y2 = subpath start)
 */
export function parsePathD(d) {
  const result = []

  // Tokenize: commands and numbers (handles negatives, exponents, implicit separators)
  const re = /([MmLlHhVvCcSsQqTtAaZz])|([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/g
  let m
  const tokens = []
  while ((m = re.exec(d)) !== null) {
    if (m[1]) tokens.push({ t: 'c', v: m[1] })
    else      tokens.push({ t: 'n', v: parseFloat(m[2]) })
  }

  // Group tokens by command
  const groups = []
  let cur = null
  for (const tok of tokens) {
    if (tok.t === 'c') { if (cur) groups.push(cur); cur = { cmd: tok.v, nums: [] } }
    else if (cur)      cur.nums.push(tok.v)
  }
  if (cur) groups.push(cur)

  let cx = 0, cy = 0, sx = 0, sy = 0
  let pcpx = null, pcpy = null

  for (const { cmd, nums } of groups) {
    const rel  = cmd !== cmd.toUpperCase() && cmd.toLowerCase() !== 'z'
    const C    = cmd.toUpperCase()
    const ox   = rel ? cx : 0
    const oy   = rel ? cy : 0

    if (C === 'M') {
      for (let i = 0; i + 1 < nums.length; i += 2) {
        cx = nums[i] + ox; cy = nums[i + 1] + oy
        if (i === 0) { sx = cx; sy = cy }
        result.push({ type: 'M', x: cx, y: cy })
        pcpx = null; pcpy = null
      }
    }
    else if (C === 'Z') {
      result.push({ type: 'Z', x1: cx, y1: cy, x2: sx, y2: sy })
      cx = sx; cy = sy; pcpx = null; pcpy = null
    }
    else if (C === 'L') {
      for (let i = 0; i + 1 < nums.length; i += 2) {
        const x = nums[i] + ox, y = nums[i + 1] + oy
        result.push({ type: 'L', x1: cx, y1: cy, x2: x, y2: y })
        cx = x; cy = y; pcpx = null; pcpy = null
      }
    }
    else if (C === 'H') {
      for (const n of nums) {
        const x = n + (rel ? cx : 0)
        result.push({ type: 'L', x1: cx, y1: cy, x2: x, y2: cy })
        cx = x; pcpx = null; pcpy = null
      }
    }
    else if (C === 'V') {
      for (const n of nums) {
        const y = n + (rel ? cy : 0)
        result.push({ type: 'L', x1: cx, y1: cy, x2: cx, y2: y })
        cy = y; pcpx = null; pcpy = null
      }
    }
    else if (C === 'C') {
      for (let i = 0; i + 5 < nums.length; i += 6) {
        const cp1x = nums[i]     + ox, cp1y = nums[i + 1] + oy
        const cp2x = nums[i + 2] + ox, cp2y = nums[i + 3] + oy
        const x    = nums[i + 4] + ox, y    = nums[i + 5] + oy
        result.push({ type: 'C', x1: cx, y1: cy, cp1x, cp1y, cp2x, cp2y, x2: x, y2: y })
        pcpx = cp2x; pcpy = cp2y; cx = x; cy = y
      }
    }
    else if (C === 'S') {
      for (let i = 0; i + 3 < nums.length; i += 4) {
        const cp1x = pcpx !== null ? 2 * cx - pcpx : cx
        const cp1y = pcpy !== null ? 2 * cy - pcpy : cy
        const cp2x = nums[i]     + ox, cp2y = nums[i + 1] + oy
        const x    = nums[i + 2] + ox, y    = nums[i + 3] + oy
        result.push({ type: 'C', x1: cx, y1: cy, cp1x, cp1y, cp2x, cp2y, x2: x, y2: y })
        pcpx = cp2x; pcpy = cp2y; cx = x; cy = y
      }
    }
    else if (C === 'Q') {
      for (let i = 0; i + 3 < nums.length; i += 4) {
        const cpx = nums[i]     + ox, cpy = nums[i + 1] + oy
        const x   = nums[i + 2] + ox, y   = nums[i + 3] + oy
        result.push({ type: 'Q', x1: cx, y1: cy, cpx, cpy, x2: x, y2: y })
        pcpx = cpx; pcpy = cpy; cx = x; cy = y
      }
    }
    else if (C === 'T') {
      for (let i = 0; i + 1 < nums.length; i += 2) {
        const cpx = pcpx !== null ? 2 * cx - pcpx : cx
        const cpy = pcpy !== null ? 2 * cy - pcpy : cy
        const x   = nums[i]     + ox, y = nums[i + 1] + oy
        result.push({ type: 'Q', x1: cx, y1: cy, cpx, cpy, x2: x, y2: y })
        pcpx = cpx; pcpy = cpy; cx = x; cy = y
      }
    }
    else if (C === 'A') {
      for (let i = 0; i + 6 < nums.length; i += 7) {
        const rx    = nums[i]
        const ry    = nums[i + 1]
        const xrot  = nums[i + 2]
        const large = nums[i + 3]
        const sweep = nums[i + 4]
        const x     = nums[i + 5] + ox
        const y     = nums[i + 6] + oy
        result.push({ type: 'A', x1: cx, y1: cy, rx, ry, xrot, large, sweep, x2: x, y2: y })
        cx = x; cy = y; pcpx = null; pcpy = null
      }
    }
  }

  return result
}

/**
 * Re-emit a segments array as one or more `d` strings, split on M commands.
 * Inverse of parsePathD for the supported subset.
 */
export function segmentsToPathDs(segs) {
  const out = []
  let cur = ''
  for (const s of segs) {
    if (s.type === 'M') {
      if (cur) out.push(cur.trim())
      cur = `M ${s.x} ${s.y}`
    } else if (s.type === 'L') {
      cur += ` L ${s.x2} ${s.y2}`
    } else if (s.type === 'C') {
      cur += ` C ${s.cp1x} ${s.cp1y} ${s.cp2x} ${s.cp2y} ${s.x2} ${s.y2}`
    } else if (s.type === 'Q') {
      cur += ` Q ${s.cpx} ${s.cpy} ${s.x2} ${s.y2}`
    } else if (s.type === 'A') {
      cur += ` A ${s.rx} ${s.ry} ${s.xrot} ${s.large} ${s.sweep} ${s.x2} ${s.y2}`
    } else if (s.type === 'Z') {
      cur += ' Z'
    }
  }
  if (cur) out.push(cur.trim())
  return out
}

/**
 * Walk a flat segments array and emit one shape group per M command.
 * Returns [{ name, from, to }] where indices are inclusive into segments.
 */
export function computeShapeGroups(segs) {
  const groups = []
  let cur = null
  for (let i = 0; i < segs.length; i++) {
    if (segs[i].type === 'M') {
      if (cur) { cur.to = i - 1; groups.push(cur) }
      cur = { name: `Group ${groups.length + 1}`, from: i, to: i }
    }
  }
  if (cur) { cur.to = segs.length - 1; groups.push(cur) }
  return groups
}
