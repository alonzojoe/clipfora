import { ChevronDown, Folder, Plus } from 'lucide-react'
import type * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { ReelSummary } from '../../../../shared/types'
import { cn } from '@renderer/lib/utils'

type Props = {
  /** the open reel's name */
  reel: string | null
  reels: ReelSummary[]
  onOpen: (name: string) => void
  onNew: () => void
}

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`
const metaOf = (r: ReelSummary): string =>
  `${count(r.clips, 'clip', 'clips')} · ${r.exports === 0 ? 'no exports yet' : count(r.exports, 'export', 'exports')}`

/** The open reel's name; its menu lists every reel, the one changed last first, with New reel on top. */
export function ReelPicker({ reel, reels, onOpen, onNew }: Props): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent): void => {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <div ref={box} className="no-drag relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Reel: ${reel ?? 'none'}. Switch reel`}
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 items-center gap-2 rounded-lg border border-input bg-surface-2 px-2.5 text-sm hover:bg-surface-3 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
      >
        <Folder className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="max-w-[220px] truncate">{reel ?? 'No reel'}</span>
        <ChevronDown className="h-3 w-3 text-muted-foreground" />
      </button>
      {open && (
        <div className="absolute top-10 left-0 z-50 w-[300px] rounded-xl border border-input bg-popover p-1.5 shadow-2xl">
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onNew()
            }}
            className="flex w-full items-center gap-2.5 rounded-lg bg-primary/10 p-2.5 text-left font-semibold text-primary text-sm hover:bg-primary/20"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Plus className="h-4 w-4" />
            </span>
            New reel
          </button>
          <div className="px-2.5 pt-2.5 pb-1 text-muted-foreground text-xs">Your reels</div>
          <div role="listbox" aria-label="Reels" className="max-h-[320px] overflow-auto">
            {reels.map((r) => (
              <button
                key={r.name}
                type="button"
                role="option"
                aria-selected={r.name === reel}
                onClick={() => {
                  setOpen(false)
                  onOpen(r.name)
                }}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-accent',
                  r.name === reel && 'bg-accent'
                )}
              >
                <span
                  className={cn(
                    'h-2 w-2 shrink-0 rounded-full',
                    r.exports > 0 ? 'bg-primary' : 'bg-muted-foreground/50'
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm">{r.name}</span>
                  <span className="block text-muted-foreground text-xs">{metaOf(r)}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
