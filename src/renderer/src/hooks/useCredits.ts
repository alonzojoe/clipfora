import { useCallback, useEffect, useState } from 'react'
import type { Credits } from '../../../shared/types'

/** How old a reading may get before the app asks ElevenLabs again when the window comes back to the front. */
const STALE_MS = 5 * 60_000

/** ElevenLabs credits for the meter: read on open, on focus when older than 5 minutes, and on `refresh`. */
export function useCredits(): { credits: Credits | null; busy: boolean; refresh: () => void } {
  const [credits, setCredits] = useState<Credits | null>(null)
  const [busy, setBusy] = useState(false)
  const refresh = useCallback(() => {
    setBusy(true)
    window.api
      .readCredits()
      .then(setCredits)
      .catch(() => {}) // keep the last reading
      .finally(() => setBusy(false))
  }, [])
  useEffect(() => {
    refresh()
  }, [refresh])
  useEffect(() => {
    const onFocus = (): void => {
      if (!credits || Date.now() - credits.at > STALE_MS) refresh()
    }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [credits, refresh])
  return { credits, busy, refresh }
}
