// Time / frame constants and formatters.

// Smallest grid unit used by the timeline (used for snapping + arrow-nudge).
export const FRAME_GRID = 1 / 30   // seconds (30 fps)

// "MM:SS.cs" — minutes : seconds . hundredths.
export function fmtTime(t) {
  const m  = Math.floor(t / 60)
  const s  = Math.floor(t % 60)
  const cs = Math.floor((t % 1) * 100)
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}
