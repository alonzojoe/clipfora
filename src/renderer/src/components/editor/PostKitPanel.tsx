import { Check, ChevronDown, Copy } from 'lucide-react'
import type * as React from 'react'
import { useEffect, useState } from 'react'
import type { PostKit } from '../../../../shared/postKit'
import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'

type Props = {
  kit: PostKit
  /** tick checklist item `index`, or take the tick off */
  onTick: (index: number, done: boolean) => void
}

/** The open clip's post kit, above the clipping prompt: what to post with it, and the caption to copy. */
export function PostKitPanel({ kit, onTick }: Props): React.JSX.Element {
  const [open, setOpen] = useState(true)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(t)
  }, [copied])
  return (
    <section aria-label="Post kit" className="flex max-h-[55%] shrink-0 flex-col border-b">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 shrink-0 items-center gap-2 px-4 text-left hover:bg-surface-2 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
      >
        <span className="font-semibold text-sm">Post kit</span>
        <span className="truncate text-muted-foreground text-xs">
          {[kit.platforms, kit.length].filter(Boolean).join(' · ')}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn('ml-auto h-4 w-4 shrink-0 transition-transform', !open && '-rotate-90')}
        />
      </button>
      {open && (
        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pb-4">
          {kit.caption && (
            <div className="rounded-lg border border-input bg-surface-2">
              <div className="flex items-center justify-between py-1 pr-1 pl-3">
                <span className="font-medium text-muted-foreground text-xs">Caption</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => window.api.copyText(kit.caption).then(() => setCopied(true))}
                >
                  {copied ? <Check /> : <Copy />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
              <p className="select-text whitespace-pre-wrap break-words px-3 pb-3 text-sm">
                {kit.caption}
              </p>
            </div>
          )}
          {kit.checklist.length > 0 && (
            <fieldset>
              <legend className="mb-1.5 font-medium text-muted-foreground text-xs">
                Checklist · {kit.checklist.filter((i) => i.done).length} of {kit.checklist.length}{' '}
                done
              </legend>
              <ul className="flex flex-col gap-1">
                {kit.checklist.map((item, i) => (
                  // items are only ever ticked, never added or moved, so their place is their identity
                  // biome-ignore lint/suspicious/noArrayIndexKey: see above
                  <li key={i}>
                    <label className="flex cursor-pointer items-start gap-2 rounded-md px-1 py-1 text-sm hover:bg-surface-2">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={(e) => onTick(i, e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary"
                      />
                      <span className={cn(item.done && 'text-muted-foreground line-through')}>
                        {item.text}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}
        </div>
      )}
    </section>
  )
}
