import {
  Combine,
  Download as DownloadIcon,
  FileAudio,
  Loader2,
  FileVideo,
  FolderOpen,
  ImageIcon,
  Scissors,
  Upload,
  X
} from 'lucide-react'
import type * as React from 'react'
import { memo, useState } from 'react'
import type { Clip, Resource, Workspace } from '../../../../shared/types'
import { Button } from '@renderer/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@renderer/components/ui/tabs'
import { Textarea } from '@renderer/components/ui/textarea'
import type { Download } from '@renderer/hooks/useWorkspace'
import { fmtSize, fmtTime } from '@renderer/lib/format'
import { cn } from '@renderer/lib/utils'
import { LinkImport } from './LinkImport'
import { BriefImport } from './BriefImport'
import { ReferenceTab } from './ReferenceTab'

type Props = {
  workspace: Workspace | null
  selectedId: string | null
  onSelect: (id: string) => void
  onImportPaths: (paths: string[]) => void
  onPick: () => void
  /** files are being copied into the reel */
  copying: boolean
  onRemove: (id: string) => void
  onInfo: (text: string) => void
  download: Download
  onAddLink: (link: string, into?: 'media' | 'reference') => void
  onCancelLink: () => void
  /** hand the clips picked to join, in order, to the clipping prompt */
  onJoin: (clips: Clip[]) => void
  /** the workspace after a reference video was added or removed */
  onReference: (w: Workspace) => void
}

function Thumb({ item }: { item: Resource }): React.JSX.Element {
  if (item.kind === 'image' && !item.missing) {
    return (
      <img
        src={item.url}
        alt=""
        draggable={false}
        className="h-9 w-9 shrink-0 rounded-md object-cover"
      />
    )
  }
  const Icon = item.kind === 'video' ? FileVideo : item.kind === 'audio' ? FileAudio : ImageIcon
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-secondary text-brand-sky">
      <Icon className="h-4 w-4" />
    </span>
  )
}

/** A tab sized to its label. Its count shows once the panel is wide enough for every count; narrower, the label shortens last. */
function Tab(props: { value: string; label: string; count: number }): React.JSX.Element {
  const { value, label, count } = props
  return (
    <TabsTrigger value={value} title={label} className="group/tab min-w-0 flex-auto gap-1 px-1.5">
      <span className="truncate">{label}</span>
      {count > 0 && (
        <span className="tabular hidden shrink-0 rounded-full bg-foreground/10 px-1.5 text-[10px] leading-4 group-data-[state=active]/tab:bg-primary-foreground/20 @[340px]/panel:inline">
          {count}
        </span>
      )}
    </TabsTrigger>
  )
}

function Row(props: {
  item: Resource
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
        <Thumb item={item} />
        <span className="min-w-0 flex-1">
          <span className="block truncate">{item.name}</span>
          <span
            className={cn(
              'block truncate text-xs',
              item.missing ? 'text-destructive' : 'text-muted-foreground'
            )}
          >
            {item.missing ? 'File not found' : `${item.kind} · ${fmtSize(item.size)}`}
          </span>
        </span>
      </button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Show ${item.name} in Finder`}
        title="Show in Finder"
        disabled={item.missing}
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

/** An exported file in the Clips tab: click it to watch it in the preview. */
function ExportRow(props: {
  item: Clip
  selected: boolean
  onSelect: () => void
}): React.JSX.Element {
  const { item, selected, onSelect } = props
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
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary">
          <DownloadIcon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate">{item.name}</span>
          <span className="block truncate text-muted-foreground text-xs">
            exported · {fmtSize(item.size)}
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
    </li>
  )
}

function ClipRow(props: {
  clip: Clip
  selected: boolean
  onSelect: () => void
  /** its place among the clips picked to join (1, 2…), or 0 when not picked */
  pick: number
  onTogglePick: () => void
}): React.JSX.Element {
  const { clip, selected, onSelect, pick, onTogglePick } = props
  return (
    <li
      className={cn(
        'group flex items-center gap-1 rounded-lg border bg-surface pr-1 hover:border-primary/60',
        selected ? 'border-primary' : 'border-border'
      )}
    >
      <label className="flex shrink-0 cursor-pointer items-center gap-1 self-stretch pl-2">
        <input
          type="checkbox"
          checked={pick > 0}
          onChange={onTogglePick}
          aria-label={`Pick ${clip.title} to join`}
          className="h-3.5 w-3.5 accent-[var(--primary)]"
        />
        {pick > 0 && <span className="tabular w-3 text-primary text-xs">{pick}</span>}
      </label>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        title={clip.path}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1.5 text-left focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/15 text-primary">
          <Scissors className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate">{clip.title}</span>
          <span className="block truncate text-muted-foreground text-xs">
            {clip.end > clip.start &&
              `${Math.round(clip.end - clip.start)} s · ${clip.source ? `from ${fmtTime(clip.start)}` : 'joined'} · `}
            {fmtSize(clip.size)}
          </span>
        </span>
      </button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Show ${clip.name} in Finder`}
        title="Show in Finder"
        onClick={() => window.api.reveal(clip.id)}
        className="opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
      >
        <FolderOpen />
      </Button>
    </li>
  )
}

/** Left panel: the files to clip from, and the campaign info that goes with them. */
export const ResourceBin = memo(function ResourceBin(props: Props): React.JSX.Element {
  const { workspace, selectedId, onSelect, onImportPaths, onPick, onRemove, onInfo } = props
  const { download, onAddLink, onCancelLink, onJoin, copying, onReference } = props
  // clips ticked to join, in the order they were ticked
  const [picks, setPicks] = useState<string[]>([])
  const togglePick = (id: string): void =>
    setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const [over, setOver] = useState(false)
  const resources = workspace?.resources ?? []
  const clips = workspace?.clips ?? []
  const exports = workspace?.exports ?? []
  const references = workspace?.reference.length ?? 0
  // a removed clip drops out of the picks
  const picked = picks.flatMap((id) => clips.filter((c) => c.id === id))

  const onDrop = (e: React.DragEvent): void => {
    e.preventDefault()
    setOver(false)
    const paths = Array.from(e.dataTransfer.files)
      .map((f) => window.api.pathForFile(f))
      .filter(Boolean)
    if (paths.length > 0) onImportPaths(paths)
  }

  return (
    <aside aria-label="Resources" className="flex w-[280px] shrink-0 flex-col border-r bg-panel">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: a drop target; the Browse button does the same by keyboard */}
      <div
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) {
            e.preventDefault()
            setOver(true)
          }
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn(
          'm-2.5 flex flex-col items-center gap-1.5 rounded-xl border-[1.5px] border-input border-dashed bg-titlebar p-3.5 text-center transition-colors',
          over && 'border-primary bg-primary/10'
        )}
      >
        {copying ? (
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        ) : (
          <Upload className="h-5 w-5 text-primary" />
        )}
        <div className="font-semibold" aria-live="polite">
          {copying ? 'Adding to this reel…' : 'Drop files here'}
        </div>
        <div className="text-muted-foreground text-xs leading-snug">
          Video, audio and images, copied into this reel. Videos become optimized MP4s.
        </div>
        <Button variant="outline" size="sm" className="mt-1" onClick={onPick}>
          Browse
        </Button>
      </div>

      <LinkImport download={download} onAdd={onAddLink} onCancel={onCancelLink} />

      <Tabs defaultValue="resources" className="@container/panel flex min-h-0 flex-1 flex-col">
        <TabsList className="mx-2.5 flex">
          <Tab value="resources" label="Resources" count={resources.length} />
          <Tab value="clips" label="Clips" count={clips.length} />
          <Tab value="reference" label="Reference" count={references} />
          <Tab value="info" label="Info" count={0} />
        </TabsList>

        <TabsContent value="resources" className="min-h-0 flex-1 overflow-y-auto p-2.5">
          {resources.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {resources.map((r) => (
                <Row
                  key={r.id}
                  item={r}
                  selected={r.id === selectedId}
                  onSelect={() => onSelect(r.id)}
                  onRemove={() => onRemove(r.id)}
                />
              ))}
            </ul>
          ) : (
            <p className="px-1 text-muted-foreground text-xs leading-snug">
              Nothing imported yet. Drop the long video you want to clip, plus any logo or music the
              campaign gives you.
            </p>
          )}
        </TabsContent>

        <TabsContent value="clips" className="min-h-0 flex-1 overflow-y-auto p-2.5">
          {picked.length > 0 && (
            <div className="mb-2 flex items-center gap-1.5">
              <Button
                size="sm"
                disabled={picked.length < 2}
                onClick={() => {
                  onJoin(picked)
                  setPicks([])
                }}
              >
                <Combine />
                Join {picked.length} in prompt
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setPicks([])}>
                Clear
              </Button>
              {picked.length < 2 && (
                <span className="text-muted-foreground text-xs">Tick one more</span>
              )}
            </div>
          )}
          {clips.length > 0 ? (
            <ul className="flex flex-col gap-1">
              {clips.map((c) => (
                <ClipRow
                  key={c.id}
                  clip={c}
                  selected={c.id === selectedId}
                  onSelect={() => onSelect(c.id)}
                  pick={picks.indexOf(c.id) + 1}
                  onTogglePick={() => togglePick(c.id)}
                />
              ))}
            </ul>
          ) : (
            <p className="px-1 text-muted-foreground text-xs leading-snug">
              No clips yet. Ask for some in the clipping prompt and they appear here, saved in
              Movies/Clipfora/clips.
            </p>
          )}
          {exports.length > 0 && (
            <>
              <h3 className="mt-3 mb-1 px-1 font-medium text-muted-foreground text-xs">
                Exported ({exports.length})
              </h3>
              <ul className="flex flex-col gap-1">
                {exports.map((e) => (
                  <ExportRow
                    key={e.id}
                    item={e}
                    selected={e.id === selectedId}
                    onSelect={() => onSelect(e.id)}
                  />
                ))}
              </ul>
            </>
          )}
        </TabsContent>

        <TabsContent value="reference" className="min-h-0 flex-1 overflow-y-auto p-2.5">
          <ReferenceTab
            workspace={workspace}
            selectedId={selectedId}
            onSelect={onSelect}
            onChange={onReference}
            download={download}
            onAddLink={(link) => onAddLink(link, 'reference')}
            onCancelLink={onCancelLink}
          />
        </TabsContent>

        <TabsContent value="info" className="flex min-h-0 flex-1 flex-col gap-2 p-2.5">
          <BriefImport info={workspace?.info ?? ''} onInfo={onInfo} />
          <label htmlFor="campaign-info" className="font-medium text-xs">
            Campaign brief
          </label>
          <Textarea
            id="campaign-info"
            value={workspace?.info ?? ''}
            onChange={(e) => onInfo(e.target.value)}
            placeholder="Paste the whole brief from the campaign page: platforms, length, hook, tags and handles, disclosure, what to avoid, and links to any footage, logos or sounds it provides."
            className="min-h-0 flex-1 resize-none bg-surface"
          />
          <p className="text-muted-foreground text-xs leading-snug">
            Saved as you type. Every clip is checked against it, and the agent fetches the footage
            it links to.
          </p>
        </TabsContent>
      </Tabs>
    </aside>
  )
})
