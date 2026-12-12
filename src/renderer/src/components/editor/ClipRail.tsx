import { Play, Square } from 'lucide-react'
import type * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { Clip } from '../../../../shared/types'
import { Button } from '@renderer/components/ui/button'
import { cn } from '@renderer/lib/utils'

function Card(props: {
  clip: Clip
  number: number
  open: boolean
  onOpen: () => void
}): React.JSX.Element {
  const { clip, number, open, onOpen } = props
  const [seconds, setSeconds] = useState<number | null>(null)
  const card = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (open) card.current?.scrollIntoView({ block: 'nearest' })
  }, [open])
  return (
    <li>
      <button
        ref={card}
        type="button"
        onClick={onOpen}
        aria-current={open}
        aria-label={`Clip ${number}: ${clip.title}`}
        title={clip.title}
        className={cn(
          'relative block aspect-[9/16] w-full overflow-hidden rounded-lg border-2 bg-black focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
          open ? 'border-primary' : 'border-border hover:border-primary/60'
        )}
      >
        {/* the first frame as a thumbnail */}
        <video
          src={`${clip.url}#t=0.1`}
          preload="metadata"
          muted
          tabIndex={-1}
          onLoadedMetadata={(e) => setSeconds(e.currentTarget.duration)}
          className="h-full w-full object-cover"
        />
        <span
          className={cn(
            'tabular absolute top-1 left-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 font-semibold text-[11px]',
            open ? 'bg-primary text-primary-foreground' : 'bg-black/70 text-white'
          )}
        >
          {number}
        </span>
        {seconds !== null && Number.isFinite(seconds) && (
          <span className="tabular absolute right-1 bottom-1 rounded bg-black/70 px-1 text-[10px] text-white">
            {Math.round(seconds)} s
          </span>
        )}
      </button>
    </li>
  )
}

type Props = {
  clips: Clip[]
  openId: string | null
  onOpen: (id: string) => void
  /** the set is playing through, clip after clip */
  playingAll: boolean
  onPlayAll: () => void
}

/** Beside the preview: the whole clip set of the open video, to watch the clips in turn and compare them. */
export function ClipRail(props: Props): React.JSX.Element {
  const { clips, openId, onOpen, playingAll, onPlayAll } = props
  const at = clips.findIndex((c) => c.id === openId)
  return (
    <nav
      aria-label="Clip set"
      className="flex w-[104px] shrink-0 flex-col border-subtle border-l bg-background"
    >
      <div className="tabular flex h-10 shrink-0 items-center justify-center border-subtle border-b text-muted-foreground text-xs">
        {at === -1 ? `${clips.length} clips` : `${at + 1} of ${clips.length}`}
      </div>
      <Button
        variant="outline"
        size="sm"
        className="mx-2.5 mt-2.5 shrink-0"
        title={playingAll ? 'Stop playing the clips' : 'Play every clip, first to last'}
        onClick={onPlayAll}
      >
        {playingAll ? <Square /> : <Play />}
        {playingAll ? 'Stop' : 'Play all'}
      </Button>
      <ol className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2.5">
        {clips.map((c, i) => (
          <Card
            key={c.url} // a remade clip keeps its id but not its link, so its thumbnail and length load again
            clip={c}
            number={i + 1}
            open={c.id === openId}
            onOpen={() => onOpen(c.id)}
          />
        ))}
      </ol>
    </nav>
  )
}
