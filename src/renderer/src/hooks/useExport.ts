import { useCallback, useEffect, useRef, useState } from 'react'

/** Where an export is: running (stage and percent), finished (the file), or failed (why). */
export type ExportState = {
  stage: 'loudness' | 'encode' | null
  percent: number
  /** which output of a several-clip export is rendering, from 1, and how many there are */
  item: number
  items: number
  /** the finished files, in the reel that exported them: the first one's name, how many, and their bytes */
  done: { reel: string; name: string; size: number; count: number } | null
  error: string | null
}

const IDLE: ExportState = { stage: null, percent: 0, item: 1, items: 1, done: null, error: null }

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
        if (e.type === 'progress')
          setState({ ...IDLE, stage: e.stage, percent: e.percent, item: e.item, items: e.items })
        else if (e.type === 'done') {
          setState({ ...IDLE, done: { reel: e.reel, name: e.name, size: e.size, count: e.count } })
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
