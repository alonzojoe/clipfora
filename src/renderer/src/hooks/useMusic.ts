import { type RefObject, useEffect, useRef, useState } from 'react'
import type { Music, Resource, Voiceover } from '../../../shared/types'

/** `long`: the open video is too long for the preview to play the music; Export still adds it. */
export type MusicState = 'off' | 'preparing' | 'ready' | 'error' | 'long'

/** How far the music may drift from the video before it is put back in step, in seconds. */
const DRIFT = 0.12

/**
 * Plays the reel's music layer beside the preview's <video>, as Export would mix it. The main process renders the
 * music for the open `item`; this follows the video's play, pause and seeks, and sets the volume live. `item` is null
 * when Export would add no music to what is open.
 */
export function useMusic(
  video: RefObject<HTMLVideoElement | null>,
  item: Resource | null,
  music: Music | null,
  /** the open clip's voiceovers: the music ducks under them too */
  lines: Voiceover[]
): MusicState {
  // everything the rendered music depends on; the volume is not part of it
  const key =
    item && music
      ? JSON.stringify([
          item.id,
          item.url,
          music.id,
          music.start,
          music.duck,
          music.fade,
          music.duck && lines.map((l) => [l.id, l.start])
        ])
      : null
  const [bed, setBed] = useState<{ key: string; url: string | null } | null>(null)
  const audio = useRef<HTMLAudioElement | null>(null)
  const volume = music?.volume ?? 0
  const id = item?.id

  useEffect(() => {
    if (!key || !id) return
    let live = true
    window.api
      .previewMusic(id)
      .catch(() => null)
      .then((url) => live && setBed({ key, url }))
    return () => {
      live = false
    }
  }, [key, id])

  const url = bed && bed.key === key ? bed.url : null
  useEffect(() => {
    const v = video.current
    if (!url || !v) return
    const a = new Audio(url)
    audio.current = a
    const follow = (): void => {
      if (Math.abs(a.currentTime - v.currentTime) > DRIFT) a.currentTime = v.currentTime
      // at the very end the music may already be over
      if (!v.paused && a.paused && !a.ended) a.play().catch(() => undefined)
    }
    const pause = (): void => a.pause()
    const events = ['playing', 'timeupdate', 'seeking'] as const
    for (const e of events) v.addEventListener(e, follow)
    v.addEventListener('pause', pause)
    v.addEventListener('waiting', pause)
    follow()
    return () => {
      for (const e of events) v.removeEventListener(e, follow)
      v.removeEventListener('pause', pause)
      v.removeEventListener('waiting', pause)
      a.pause()
      audio.current = null
    }
  }, [url, video])

  // after the effect above, so a song that just loaded gets its volume too
  useEffect(() => {
    if (audio.current) audio.current.volume = volume
  }, [volume, url])

  if (!key) return 'off'
  if (bed?.key !== key) return 'preparing'
  return bed.url ? 'ready' : 'error'
}
