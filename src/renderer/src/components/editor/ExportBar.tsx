import { Check, Eraser, TriangleAlert, X } from 'lucide-react'
import type * as React from 'react'
import { useEffect, useState } from 'react'
import { Button } from '@renderer/components/ui/button'
import type { ExportState } from '@renderer/hooks/useExport'
import { fmtSize } from '@renderer/lib/format'

type Props = {
  state: ExportState
  /** the open reel: a done line belongs to the reel that exported, so it hides in any other */
  reel: string | null
  onDismiss: () => void
  /** bytes the last cleanup freed, or null before one */
  freed: number | null
  onCleanup: () => void
}

/** The line under the title bar after an export: the file with Show in Finder, or why it failed. */
export function ExportBar({
  state,
  reel,
  onDismiss,
  freed,
  onCleanup
}: Props): React.JSX.Element | null {
  const { error } = state
  const done = state.done?.reel === reel ? state.done : null
  // what Clean up reel would free, read when an export lands (null while unknown)
  const [spare, setSpare] = useState<{ name: string; bytes: number } | null>(null)
  const name = done?.name
  useEffect(() => {
    if (!name) return
    let live = true
    window.api.planCleanup().then((bytes) => live && setSpare({ name, bytes }))
    return () => {
      live = false
    }
  }, [name])
  const bytes = spare && spare.name === name ? spare.bytes : null
  if (!done && !error) return null
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={
        error
          ? 'flex h-9 shrink-0 items-center gap-2 border-b bg-destructive/10 px-4 text-destructive text-sm'
          : 'flex h-9 shrink-0 items-center gap-2 border-b bg-primary/10 px-4 text-sm'
      }
    >
      {done ? (
        <>
          <Check className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0 truncate">
            Exported{' '}
            <span className="font-semibold">
              {done.count > 1 ? `${done.count} clips` : done.name}
            </span>{' '}
            · {fmtSize(done.size)}
          </span>
          <Button variant="ghost" size="sm" onClick={() => window.api.revealExport(done.name)}>
            Show in Finder
          </Button>
          {freed === null && bytes === 0 ? (
            <span className="text-muted-foreground">Nothing to clean up</span>
          ) : freed === null ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={onCleanup}
              title="Delete this reel's copied sources, transcripts, assets, scratch files and the AI's preview videos. Exports and post kits stay. Asks first."
            >
              <Eraser />
              Clean up reel{bytes ? ` · frees ${fmtSize(bytes)}` : ''}
            </Button>
          ) : (
            <span className="text-muted-foreground">
              {freed > 0 ? `Cleaned up, freed ${fmtSize(freed)}` : 'Nothing was cleaned'}
            </span>
          )}
        </>
      ) : (
        <>
          <TriangleAlert className="h-4 w-4 shrink-0" />
          <span className="min-w-0 select-text truncate" title={error ?? ''}>
            Export failed: {error}
          </span>
        </>
      )}
      <div className="flex-1" />
      <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onDismiss}>
        <X />
      </Button>
    </div>
  )
}
