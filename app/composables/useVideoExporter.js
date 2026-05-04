import { Muxer, ArrayBufferTarget } from 'mp4-muxer'

// Generic frame-by-frame MP4 encoder. The caller provides a `drawFrame`
// function that paints a 0..1 normalized progress onto the canvas; this
// composable handles the WebCodecs VideoEncoder + mp4-muxer pipeline.
//
// Pure dependency injection — no scene/store coupling.
//
// Returns a Promise<Blob>. Throws with a clear message if WebCodecs isn't
// supported or if encoding fails. Cancel via AbortSignal.
export function useVideoExporter() {
  /**
   * @param {object} opts
   * @param {number} opts.width        output width  (px)
   * @param {number} opts.height       output height (px)
   * @param {number} opts.fps          frames / second
   * @param {number} opts.bitrate      bits / second
   * @param {number} opts.durationSec  total seconds to encode
   * @param {(ctx, t01) => void} opts.drawFrame  paint a frame at progress 0..1
   * @param {(pct: number) => void} [opts.onProgress]  0..100
   * @param {AbortSignal} [opts.signal]  abort the export
   * @returns {Promise<Blob>}
   */
  async function encodeMp4(opts) {
    const { width, height, fps, bitrate, durationSec, drawFrame, onProgress, signal } = opts

    if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
      throw new Error('MP4 export requires WebCodecs (Chrome 94+, Edge 94+, or Firefox 130+).')
    }
    if (durationSec <= 0)      throw new Error('Clip duration must be greater than zero.')
    if (width < 64 || height < 64) throw new Error('Output dimensions must be at least 64×64.')

    const totalFrames = Math.max(1, Math.round(durationSec * fps))

    // Off-DOM canvas (no need to mount it — the VideoEncoder reads pixels directly)
    const canvas = document.createElement('canvas')
    canvas.width  = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    // Muxer
    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video:  { codec: 'avc', width, height },
      fastStart: 'in-memory',
    })

    // Encoder
    let encodeError = null
    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error:  (e) => { encodeError = e },
    })
    encoder.configure({
      codec    : 'avc1.4d0034',     // H.264 High Profile 5.2
      width, height,
      bitrate,
      framerate: fps,
    })

    // Loop
    try {
      for (let i = 0; i <= totalFrames; i++) {
        if (signal?.aborted)   throw new Error('Export cancelled.')
        if (encodeError)       throw encodeError

        const t01 = totalFrames === 0 ? 0 : i / totalFrames
        drawFrame(ctx, t01)

        const frame = new VideoFrame(canvas, { timestamp: Math.round((i / fps) * 1_000_000) })
        encoder.encode(frame, { keyFrame: i % fps === 0 })
        frame.close()

        onProgress?.(Math.round(t01 * 100))

        // Yield to the UI every 10 frames so the modal stays responsive
        if (i % 10 === 0) await new Promise(r => setTimeout(r, 0))
      }

      await encoder.flush()
      muxer.finalize()
    } catch (err) {
      try { encoder.close() } catch {}
      throw err
    }

    return new Blob([muxer.target.buffer], { type: 'video/mp4' })
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob)
    const a   = document.createElement('a')
    a.href     = url
    a.download = filename
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return { encodeMp4, downloadBlob }
}
