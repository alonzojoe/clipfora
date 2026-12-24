import { Check, ChevronDown, Copy } from 'lucide-react'
import type * as React from 'react'
import { useEffect, useState } from 'react'
import { leftText, type PostKit, SUBMIT_MS, submitLeft } from '../../../../shared/postKit'
import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'

type Props = {
  kit: PostKit
  /** tick checklist item `index`, or take the tick off */
  onTick: (index: number, done: boolean) => void
  /** save that the clip was posted now */
  onPosted: () => void
}

/** The ms left in the submit window, ticking each second while it runs; remount it when `postedAt` changes. */
function useSubmitLeft(postedAt: number | null): number | null {
  const [now, setNow] = useState(Date.now)
  const left = submitLeft(postedAt, now)
  const running = left !== null && left > 0
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [running])
  return left
}

/** The minutes left to submit, in the title bar, so they show while the panel is scrolled or closed. */
function HeaderLeft({ postedAt }: { postedAt: number | null }): React.JSX.Element | null {
  const left = useSubmitLeft(postedAt)
  if (!left) return null
  return (
    <span
      aria-label={`${leftText(left)} left to submit the link`}
      className={cn(
        'shrink-0 rounded-full px-2 py-0.5 font-mono text-xs tabular',
        left <= 5 * 60_000 ? 'bg-amber-500/20' : 'bg-primary/15'
      )}
    >
      {leftText(left)}
    </span>
  )
}

/**
 * The submit window: before posting a button that starts it, then the minutes left to submit the link, read from the
 * saved time each second, so it is right after a restart too.
 */
function SubmitWindow({
  postedAt,
  onPosted
}: {
  postedAt: number | null
  onPosted: () => void
}): React.JSX.Element {
  const left = useSubmitLeft(postedAt)
  if (left === null)
    return (
      <div className="flex items-center gap-3">
        <Button size="sm" onClick={onPosted}>
          I posted it
        </Button>
        <span className="text-muted-foreground text-xs">
          Starts the {SUBMIT_MS / 60_000} minutes to submit the link on Content Rewards
        </span>
      </div>
    )
  return (
    <div
      role="timer"
      aria-live="off"
      className={cn(
        'flex items-center gap-3 rounded-lg border px-3 py-2 text-sm',
        left === 0
          ? 'border-input text-muted-foreground'
          : left <= 5 * 60_000
            ? 'border-amber-500/60 bg-amber-500/10'
            : 'border-primary/50 bg-primary/10'
      )}
    >
      {left > 0 ? (
        <span>
          Submit the link: <span className="font-mono font-semibold tabular">{leftText(left)}</span>{' '}
          left
        </span>
      ) : (
        <span>The {SUBMIT_MS / 60_000} minutes to submit the link are over</span>
      )}
      <Button variant="ghost" size="sm" className="ml-auto" onClick={onPosted}>
        Posted again
      </Button>
    </div>
  )
}

/** The open clip's post kit, above the clipping prompt: what to post with it, and the caption to copy. */
export function PostKitPanel({ kit, onTick, onPosted }: Props): React.JSX.Element {
  // closed or open stays as the user left it, across clips and restarts
  const [open, setOpen] = useState(() => localStorage.getItem('clipfora:postKit') !== 'closed')
  const toggle = (): void => {
    localStorage.setItem('clipfora:postKit', open ? 'closed' : 'open')
    setOpen(!open)
  }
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
        onClick={toggle}
        className="flex h-11 shrink-0 items-center gap-2 px-4 text-left hover:bg-surface-2 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
      >
        <span className="shrink-0 font-semibold text-sm">Post kit</span>
        <span className="min-w-0 flex-1 truncate text-muted-foreground text-xs">
          {[kit.platforms, kit.length].filter(Boolean).join(' · ')}
        </span>
        <HeaderLeft key={kit.postedAt ?? 'not posted'} postedAt={kit.postedAt} />
        <ChevronDown
          aria-hidden="true"
          className={cn('h-4 w-4 shrink-0 transition-transform', !open && '-rotate-90')}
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
          {/* a new posted time remounts it, so the countdown starts from a fresh clock */}
          <SubmitWindow
            key={kit.postedAt ?? 'not posted'}
            postedAt={kit.postedAt}
            onPosted={onPosted}
          />
        </div>
      )}
    </section>
  )
}
