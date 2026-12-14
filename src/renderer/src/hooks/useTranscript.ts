import { useCallback, useEffect, useRef, useState } from 'react'
import type { Caption } from '../../../shared/srt'
import type { Resource } from '../../../shared/types'

/** The open file's transcription: running (percent), or why it failed. */
export type Transcribing = { percent: number | null; error: string | null }

/** one list, so a file without captions does not look changed on every render */
const NONE: Caption[] = []

type Api = {
  /** the open file's captions, empty until it is transcribed */
  captions: Caption[]
  transcribing: Transcribing
  start: () => void
  stop: () => void
}

/**
 * Captions of the open file, and the whisper.cpp run that makes them. `onDone` reloads the workspace, which
 * gives the file its transcript path and so loads the captions.
 */
export function useTranscript(resource: Resource | null, onDone: () => void): Api {
  // only an imported file that has a transcript has captions to load
  const key = resource?.transcript ? resource.id : null
  const [loaded, setLoaded] = useState<{ key: string | null; captions: Caption[] }>({
    key: null,
    captions: []
  })
  useEffect(() => {
    if (!key) return
    let live = true
    window.api.getTranscript(key).then((captions) => live && setLoaded({ key, captions }))
    return () => {
      live = false
    }
  }, [key])

  const [transcribing, setTranscribing] = useState<Transcribing>({ percent: null, error: null })
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })
  useEffect(
    () =>
      window.api.onTranscribe((e) => {
        if (e.type === 'progress') setTranscribing({ percent: e.percent, error: null })
        else if (e.type === 'error') setTranscribing({ percent: null, error: e.text })
        else setTranscribing({ percent: null, error: null })
        if (e.type === 'done') done.current()
      }),
    []
  )

  const id = resource?.id
  const start = useCallback(() => {
    if (id) window.api.transcribe(id)
  }, [id])
  const stop = useCallback(() => {
    window.api.stopTranscribe()
  }, [])

  return { captions: loaded.key === key ? loaded.captions : NONE, transcribing, start, stop }
}
