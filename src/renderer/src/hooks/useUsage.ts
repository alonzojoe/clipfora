import { useCallback, useEffect, useState } from 'react'
import type { ClaudeUsage } from '../../../shared/types'
import type { RunsLeft } from '@renderer/lib/usage'

/** How old a reading may get before the app asks Claude Code again on its own. */
const STALE_MS = 15 * 60_000

type Api = { usage: ClaudeUsage | null; left: RunsLeft | null; busy: boolean; refresh: () => void }

/**
 * Claude plan limits for the meter. Shows the last saved reading at once, then asks Claude Code when it is older
 * than 15 minutes, on open and whenever the window comes back to the front. Agent runs update it by themselves.
 */
export function useUsage(): Api {
  const [usage, setUsage] = useState<ClaudeUsage | null>(null)
  const [left, setLeft] = useState<RunsLeft | null>(null)
  // every new reading comes with a new estimate of how many more agent requests fit
  const show = useCallback((u: ClaudeUsage | null) => {
    setUsage(u)
    window.api
      .getRunsLeft()
      .then(setLeft)
      .catch(() => {})
  }, [])
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(() => {
    setBusy(true)
    window.api
      .refreshUsage()
      .then(show)
      .catch(() => {}) // keep the last reading
      .finally(() => setBusy(false))
  }, [show])

  useEffect(() => {
    const check = (): void => {
      window.api
        .getUsage()
        .then((u) => {
          show(u)
          if (!u || Date.now() - u.at > STALE_MS) refresh()
        })
        .catch(() => {})
    }
    check()
    window.addEventListener('focus', check)
    const off = window.api.onUsage(show)
    return () => {
      window.removeEventListener('focus', check)
      off()
    }
  }, [refresh, show])

  return { usage, left, busy, refresh }
}
