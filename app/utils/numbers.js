// Math + number formatters.

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

// Round to 2 significant figures — used by coordinate labels next to control
// points so dense labels read cleanly (e.g. 314 → 310, 953 → 950, 46 → 46).
export function fmtSig(n) {
  const v = Math.round(n)
  if (v === 0) return '0'
  const d = Math.floor(Math.log10(Math.abs(v)))
  const factor = Math.pow(10, d - 1)
  return String(Math.round(v / factor) * factor)
}
