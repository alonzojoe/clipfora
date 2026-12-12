import { useCallback, useEffect, useState } from 'react'
import type { ClipCount } from '../../../shared/types'

/**
 * How many clips to make from one long video and export together, saved by the main process. Read again when the open
 * `reel` changes, since a new reel starts at 1.
 */
export function useClipCount(reel: string): { count: ClipCount; setCount: (c: ClipCount) => void } {
  const [count, setState] = useState<ClipCount>(1)
  useEffect(() => {
    window.api.getClipCount().then(setState)
  }, [reel])
  const setCount = useCallback((c: ClipCount) => {
    window.api.setClipCount(c).then(setState)
  }, [])
  return { count, setCount }
}
