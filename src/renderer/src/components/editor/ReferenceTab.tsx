import { FolderOpen, X } from 'lucide-react'
import type * as React from 'react'
import type { Clip, Workspace } from '../../../../shared/types'
import { Button } from '@renderer/components/ui/button'
import { fmtSize } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'

type Props = {
  workspace: Workspace | null
  selectedId: string | null
  onSelect: (id: string) => void
  /** the workspace after a reference video changed */
  onChange: (w: Workspace) => void
}

function ReferenceRow(props: {
  item: Clip
  selected: boolean
  onSelect: () => void
  onRemove: () => void
}): React.JSX.Element {
  const { item, selected, onSelect, onRemove } = props
  return (
    <li
      className={cn(
        'group flex items-center gap-1 rounded-lg border bg-surface pr-1 hover:border-primary/60',
        selected ? 'border-primary' : 'border-border'
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        title={item.path}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1.5 text-left focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
      >
        {/* the first frame as a thumbnail: references are vertical, so a tall frame */}
        <video
          src={`${item.url}#t=0.1`}
          preload="metadata"
          muted
          tabIndex={-1}
          className="h-12 w-[27px] shrink-0 rounded-md bg-secondary object-cover"
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate">{item.name}</span>
          <span className="block truncate text-muted-foreground text-xs">
            reference · {fmtSize(item.size)}
          </span>
        </span>
      </button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Show ${item.name} in Finder`}
        title="Show in Finder"
        onClick={() => window.api.reveal(item.id)}
        className="opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
      >
        <FolderOpen />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Remove ${item.name}`}
        title="Delete from this reel (asks first)"
        onClick={onRemove}
        className="opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
      >
        <X />
      </Button>
    </li>
  )
}

/** The Reference tab: videos whose editing style the clips copy, never their footage or sound. */
export function ReferenceTab({
  workspace,
  selectedId,
  onSelect,
  onChange
}: Props): React.JSX.Element {
  const items = workspace?.reference ?? []
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <h3 className="font-medium text-xs">Reference videos</h3>
        <span className="tabular shrink-0 text-muted-foreground text-xs">{items.length} of 5</span>
      </div>
      <p className="px-1 text-muted-foreground text-xs leading-snug">
        The agent copies how these are edited: captions, framing, hook title and effects. Their
        footage and sound never go in a clip.
      </p>
      {items.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {items.map((r) => (
            <ReferenceRow
              key={r.id}
              item={r}
              selected={r.id === selectedId}
              onSelect={() => onSelect(r.id)}
              onRemove={() => window.api.removeReference(r.id).then(onChange)}
            />
          ))}
        </ul>
      ) : (
        <p className="px-1 text-muted-foreground text-xs leading-snug">
          No reference videos yet. Add a reel or short whose editing you want copied.
        </p>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="w-full justify-start text-muted-foreground"
        title="Open this reel's reference folder in Finder"
        onClick={() => window.api.openReference()}
      >
        <FolderOpen />
        Open folder
      </Button>
    </div>
  )
}
