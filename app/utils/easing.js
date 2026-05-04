// Curated 8-function easing set (Penner-style).
// Pure data + functions, no Vue dependencies.

const _bounceOut = (t) => {
  const n = 7.5625, d = 2.75
  if (t < 1 / d)        return n * t * t
  if (t < 2 / d) { t -= 1.5 / d; return n * t * t + 0.75 }
  if (t < 2.5 / d) { t -= 2.25 / d; return n * t * t + 0.9375 }
  t -= 2.625 / d
  return n * t * t + 0.984375
}

export const EASINGS = {
  linear:         t => t,
  easeIn:         t => t * t,
  easeOut:        t => 1 - (1 - t) * (1 - t),
  easeInOut:      t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  easeInOutCubic: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  easeOutBack:    t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2),
  easeOutElastic: t => {
    if (t === 0 || t === 1) return t
    const c4 = (2 * Math.PI) / 3
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1
  },
  easeOutBounce:  t => _bounceOut(t),
}

export const EASING_NAMES = Object.keys(EASINGS)
