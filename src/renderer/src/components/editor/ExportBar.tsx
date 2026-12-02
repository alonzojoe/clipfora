import { Check, Eraser, TriangleAlert, X } from 'lucide-react'
import type * as React from 'react'
import { Button } from '@renderer/components/ui/button'
import type { ExportState } from '@renderer/hooks/useExport'
import { fmtSize } from '@renderer/lib/format'

type Props = {
  state: ExportState
  onDismiss: () => void
  /** bytes the last cleanup freed, or null before one */
  freed: number | null
  onCleanup: () => void
}

/** The line under the title bar after an export: the file with Show in Finder, or why it failed. */
export function ExportBar({ state, onDismiss, freed, onCleanup }: Props): React.JSX.Element | null {
  const { done, error } = state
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
            Exported <span className="font-semibold">{done.name}</span> · {fmtSize(done.size)}
          </span>
          <Button variant="ghost" size="sm" onClick={() => window.api.revealExport(done.name)}>
            Show in Finder
          </Button>
          {freed === null ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={onCleanup}
              title="Delete this reel's copied sources, transcripts, assets and scratch files. Clips and exports stay. Asks first."
            >
              <Eraser />
              Clean up reel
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
