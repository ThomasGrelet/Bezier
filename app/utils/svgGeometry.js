// Pure 2D geometry helpers used by both the morph engine and the camera preset.

// Bounding box of a flat segments array.
export function computeSegmentsBounds(segs) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  const ext = (x, y) => {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  for (const s of segs) {
    if (s.type === 'M') ext(s.x, s.y)
    if (s.type === 'L' || s.type === 'C' || s.type === 'Q' || s.type === 'A' || s.type === 'Z') ext(s.x2, s.y2)
    if (s.type === 'C') { ext(s.cp1x, s.cp1y); ext(s.cp2x, s.cp2y) }
    if (s.type === 'Q') ext(s.cpx, s.cpy)
  }
  if (minX === Infinity) return { x: 0, y: 0, w: 100, h: 100 }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}

// Bounding box of an array of {x,y} points, with proportional padding.
export function bboxOf(pts, pad = 0.28) {
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y)
  const x0 = Math.min(...xs), x1 = Math.max(...xs)
  const y0 = Math.min(...ys), y1 = Math.max(...ys)
  const pw = (x1 - x0) * pad, ph = (y1 - y0) * pad
  return { x: x0 - pw, y: y0 - ph, w: x1 - x0 + pw * 2, h: y1 - y0 + ph * 2 }
}

// Adjust a bbox to a target aspect ratio by widening or heightening (never cropping).
export function fitAspect(bb, aspect) {
  const a = bb.w / bb.h
  if (a > aspect) {
    const nh = bb.w / aspect
    return { x: bb.x, y: bb.y - (nh - bb.h) / 2, w: bb.w, h: nh }
  }
  const nw = bb.h * aspect
  return { x: bb.x - (nw - bb.w) / 2, y: bb.y, w: nw, h: bb.h }
}

// Linear interpolation of two camera viewports (rect bboxes).
export function lerpCam(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    w: a.w + (b.w - a.w) * t,
    h: a.h + (b.h - a.h) * t,
  }
}

// (t in [0,1]) → {x,y} on a rectangle's perimeter, starting top-left, going clockwise.
export function pointOnRect(x, y, w, h, t) {
  const peri = 2 * (w + h)
  let d = ((t % 1) + 1) % 1 * peri
  if (d <= w)            return { x: x + d,                   y }
  if (d <= w + h)        return { x: x + w,                   y: y + (d - w) }
  if (d <= 2 * w + h)    return { x: x + w - (d - w - h),     y: y + h }
  return                        { x,                          y: y + h - (d - 2 * w - h) }
}

// (shape, bounds) → fn(t in [0,1]) → {x,y} traversing the shape's perimeter.
export function shapePointFn(shape, b) {
  const cx = b.x + b.w / 2
  const cy = b.y + b.h / 2
  if (shape === 'square') {
    const s = Math.min(b.w, b.h)
    return (t) => pointOnRect(cx - s / 2, cy - s / 2, s, s, t)
  }
  if (shape === 'rectangle') {
    return (t) => pointOnRect(b.x, b.y, b.w, b.h, t)
  }
  if (shape === 'circle') {
    const r = Math.min(b.w, b.h) / 2
    return (t) => ({
      x: cx + r * Math.cos(t * 2 * Math.PI - Math.PI / 2),
      y: cy + r * Math.sin(t * 2 * Math.PI - Math.PI / 2),
    })
  }
  return null
}
