import { useCallback, useEffect, useState } from 'react'
import type { PostKit } from '../../../shared/postKit'

/**
 * The post kit of the open clip or export `id`, read again whenever `version` changes, such as after an agent run
 * that may have rewritten it. Ticks and posting are saved to the kit file by the main process.
 */
export function usePostKit(
  id: string | null,
  version: unknown
): {
  kit: PostKit | null
  /** tick the checklist item that reads `item`, or take the tick off */
  tick: (item: string, done: boolean) => void
  posted: () => void
} {
  const [read, setRead] = useState<{ id: string; kit: PostKit | null } | null>(null)
  useEffect(() => {
    if (!id) return
    let live = true
    window.api
      .getPostKit(id)
      .catch(() => null)
      .then((kit) => live && setRead({ id, kit }))
    return () => {
      live = false
    }
  }, [id, version])
  const save = useCallback(
    (change: Promise<PostKit | null>) => {
      if (id)
        change.then(
          (kit) => setRead({ id, kit }),
          () => {}
        )
    },
    [id]
  )
  const tick = useCallback(
    (item: string, done: boolean) => id && save(window.api.tickPostKit(id, item, done)),
    [id, save]
  )
  const posted = useCallback(() => id && save(window.api.postedPostKit(id)), [id, save])
  // a kit read for another clip is not shown while the open one loads
  return { kit: read && read.id === id ? read.kit : null, tick, posted }
}
