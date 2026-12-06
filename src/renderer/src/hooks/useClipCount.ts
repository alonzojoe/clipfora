import { useCallback, useEffect, useState } from 'react'
import type { ClipCount } from '../../../shared/types'

/** How many clips to make from one long video and export together, saved by the main process. */
export function useClipCount(): { count: ClipCount; setCount: (c: ClipCount) => void } {
  const [count, setState] = useState<ClipCount>(1)
  useEffect(() => {
    window.api.getClipCount().then(setState)
  }, [])
  const setCount = useCallback((c: ClipCount) => {
    window.api.setClipCount(c).then(setState)
  }, [])
  return { count, setCount }
}
