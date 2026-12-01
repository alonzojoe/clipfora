import { useCallback, useEffect, useState } from 'react'
import type { Fps } from '../../../shared/types'

/** The export frame rate, saved by the main process. It also sets how far the arrow keys step. */
export function useFps(): { fps: Fps; setFps: (f: Fps) => void } {
  const [fps, setState] = useState<Fps>(30)
  useEffect(() => {
    window.api.getFps().then(setState)
  }, [])
  const setFps = useCallback((f: Fps) => {
    window.api.setFps(f).then(setState)
  }, [])
  return { fps, setFps }
}
