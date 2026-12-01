import { useCallback, useEffect, useRef, useState } from 'react'

/** Where an export is: running (stage and percent), finished (the file), or failed (why). */
export type ExportState = {
  stage: 'loudness' | 'encode' | null
  percent: number
  /** the finished file, in the reel that exported it */
  done: { reel: string; name: string; size: number } | null
  error: string | null
}

const IDLE: ExportState = { stage: null, percent: 0, done: null, error: null }

type Api = ExportState & {
  running: boolean
  start: (id: string, fill: boolean) => void
  stop: () => void
  /** close the done or error line */
  dismiss: () => void
}

/** The export of the open item. `onDone` runs when a file lands in output/, so the reel list can update. */
export function useExport(onDone: () => void): Api {
  const [state, setState] = useState<ExportState>(IDLE)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })
  useEffect(
    () =>
      window.api.onExport((e) => {
        if (e.type === 'progress') setState({ ...IDLE, stage: e.stage, percent: e.percent })
        else if (e.type === 'done') {
          setState({ ...IDLE, done: { reel: e.reel, name: e.name, size: e.size } })
          done.current()
        } else if (e.type === 'error') setState({ ...IDLE, error: e.text })
        else setState(IDLE)
      }),
    []
  )
  const start = useCallback((id: string, fill: boolean) => {
    setState({ ...IDLE, stage: 'loudness' })
    window.api.exportItem(id, fill)
  }, [])
  const stop = useCallback(() => {
    window.api.stopExport()
  }, [])
  const dismiss = useCallback(() => setState(IDLE), [])
  return { ...state, running: state.stage !== null, start, stop, dismiss }
}
