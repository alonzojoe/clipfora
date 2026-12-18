import { type RefObject, useEffect } from 'react'
import type { Voiceover } from '../../../shared/types'

/** How far a line may drift from the video before it is put back in step, in seconds. */
const DRIFT = 0.12

/**
 * Plays the open clip's voiceovers beside the preview's <video>, each from its start, as Export mixes them. It checks
 * every frame while the video plays, so a line starts on time, and stops them all on pause, seek or the end.
 */
export function useVoiceovers(video: RefObject<HTMLVideoElement | null>, lines: Voiceover[]): void {
  useEffect(() => {
    const v = video.current
    if (!v || lines.length === 0) return
    const voices = lines.map((l) => ({ start: l.start, a: new Audio(l.url) }))
    let frame = 0
    const follow = (): void => {
      for (const { start, a } of voices) {
        const at = v.currentTime - start
        const inside = at >= 0 && (Number.isNaN(a.duration) || at < a.duration)
        if (!inside || v.paused) {
          if (!a.paused) a.pause()
          continue
        }
        if (Math.abs(a.currentTime - at) > DRIFT) a.currentTime = at
        if (a.paused) a.play().catch(() => undefined)
      }
    }
    const tick = (): void => {
      follow()
      frame = v.paused ? 0 : requestAnimationFrame(tick)
    }
    const playing = (): void => {
      cancelAnimationFrame(frame)
      tick()
    }
    const events = ['pause', 'waiting', 'seeking', 'seeked', 'ended'] as const
    v.addEventListener('playing', playing)
    for (const e of events) v.addEventListener(e, follow)
    if (!v.paused) playing()
    return () => {
      cancelAnimationFrame(frame)
      v.removeEventListener('playing', playing)
      for (const e of events) v.removeEventListener(e, follow)
      for (const { a } of voices) {
        a.pause()
        a.src = ''
      }
    }
  }, [video, lines])
}
