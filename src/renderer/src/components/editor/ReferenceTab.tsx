import { FolderOpen, Loader2, Upload, X } from 'lucide-react'
import type * as React from 'react'
import { useState } from 'react'
import { REFERENCE_LIMIT, type Reference, type Workspace } from '../../../../shared/types'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { fmtSize } from '@renderer/lib/format'
import type { Download } from '@renderer/hooks/useWorkspace'
import { cn } from '@renderer/lib/utils'
import { LinkImport } from './LinkImport'

type Props = {
  workspace: Workspace | null
  selectedId: string | null
  onSelect: (id: string) => void
  /** the workspace after a reference video changed */
  onChange: (w: Workspace) => void
  download: Download
  onAddLink: (link: string) => void
  onCancelLink: () => void
}

function ReferenceRow(props: {
  item: Reference
  selected: boolean
  onSelect: () => void
  onRemove: () => void
  /** the note changed: the open workspace keeps it, so the tab shows it when it comes back */
  onNote: (note: string) => void
}): React.JSX.Element {
  const { item, selected, onSelect, onRemove, onNote } = props
  // saved as you type, like the brief; kept here so typing never waits on the main process
  const [note, setNote] = useState(item.note)
  return (
    <li
      className={cn(
        'group flex flex-col rounded-lg border bg-surface hover:border-primary/60',
        selected ? 'border-primary' : 'border-border'
      )}
    >
      <div className="flex items-center gap-1 pr-1">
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
      </div>
      <Input
        value={note}
        onChange={(e) => {
          setNote(e.target.value)
          onNote(e.target.value)
          window.api.setReferenceNote(item.id, e.target.value)
        }}
        maxLength={300}
        aria-label={`What to copy from ${item.name}`}
        placeholder="What to copy? e.g. captions only"
        className="h-7 rounded-t-none border-0 border-border border-t bg-transparent px-2 text-xs focus-visible:ring-0"
      />
    </li>
  )
}

/** The Reference tab: videos whose editing style the clips copy, never their footage or sound. */
export function ReferenceTab(props: Props): React.JSX.Element {
  const { workspace, selectedId, onSelect, onChange, download, onAddLink, onCancelLink } = props
  const items = workspace?.reference ?? []
  const full = items.length >= REFERENCE_LIMIT
  const [over, setOver] = useState(false)
  const [copying, setCopying] = useState(false)
  const add = (job: Promise<Workspace>): void => {
    setCopying(true)
    job.then(onChange).finally(() => setCopying(false))
  }
  // one add at a time, a link download included, so two adds never both fit under the limit
  const busy = copying || download.percent !== null
  const onDrop = (e: React.DragEvent): void => {
    e.preventDefault()
    setOver(false)
    if (busy) return
    const paths = Array.from(e.dataTransfer.files)
      .map((f) => window.api.pathForFile(f))
      .filter(Boolean)
    if (paths.length > 0) add(window.api.addReferences(paths))
  }
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a drop target; the Browse button does the same by keyboard
    <div
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setOver(true)
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false)
      }}
      onDrop={onDrop}
      className={cn(
        'flex min-h-full flex-col gap-2 rounded-lg',
        over && 'bg-primary/5 ring-1 ring-primary'
      )}
    >
      <div className="flex items-center justify-between gap-2 px-1">
        <h3 className="font-medium text-xs">Reference videos</h3>
        <span
          className={cn(
            'tabular shrink-0 text-xs',
            full ? 'text-primary' : 'text-muted-foreground'
          )}
        >
          {items.length} of {REFERENCE_LIMIT}
        </span>
      </div>
      <p className="px-1 text-muted-foreground text-xs leading-snug">
        The agent copies how these are edited: captions, framing, hook title and effects. Their
        footage and sound never go in a clip.
      </p>
      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          className="min-w-0 flex-1"
          disabled={full || busy}
          title={
            full
              ? `A reel holds ${REFERENCE_LIMIT} reference videos: remove one to add another`
              : 'Pick one or more videos'
          }
          onClick={() => add(window.api.pickReferences())}
        >
          {copying ? <Loader2 className="animate-spin" /> : <Upload />}
          <span className="truncate">{copying ? 'Copying…' : 'Add videos'}</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 text-muted-foreground"
          title="Open this reel's reference folder in Finder"
          onClick={() => window.api.openReference()}
        >
          <FolderOpen />
          Folder
        </Button>
      </div>
      <p className="px-1 text-muted-foreground text-xs leading-snug">
        {full
          ? 'Full. Remove a video to add another.'
          : 'Or drop videos anywhere on this tab, several at once.'}
      </p>
      {!full && (
        <LinkImport
          download={download}
          onAdd={onAddLink}
          onCancel={onCancelLink}
          placeholder="Or paste a TikTok, Reels or YouTube link"
          hint="Public videos only. It downloads into this reel's reference folder."
          className="mx-0 mb-0"
        />
      )}
      {items.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {items.map((r) => (
            <ReferenceRow
              key={r.id}
              item={r}
              selected={r.id === selectedId}
              onSelect={() => onSelect(r.id)}
              onRemove={() => window.api.removeReference(r.id).then(onChange)}
              onNote={(note) =>
                workspace &&
                onChange({
                  ...workspace,
                  reference: items.map((x) => (x.id === r.id ? { ...x, note } : x))
                })
              }
            />
          ))}
        </ul>
      ) : (
        <p className="px-1 text-muted-foreground text-xs leading-snug">
          No reference videos yet. Add a reel or short whose editing you want copied.
        </p>
      )}
    </div>
  )
}
