import { Download, Eraser, Loader2, Plus, Trash2, X } from 'lucide-react'
import type * as React from 'react'
import logo from '@renderer/assets/logo.svg'
import { Button } from '@renderer/components/ui/button'
import type { ExportState } from '@renderer/hooks/useExport'
import type { ClipCount, Fps, ReelSummary } from '../../../../shared/types'
import { ClipCountSwitch } from './ClipCountSwitch'
import { FpsSwitch } from './FpsSwitch'
import { ReelPicker } from './ReelPicker'
import { ThemeSwitch } from './ThemeSwitch'

type Props = {
  reel: string | null
  reels: ReelSummary[]
  onOpenReel: (name: string) => void
  onNewReel: () => void
  /** empty the open reel to free its space, after a confirm */
  onEmptyReel: () => void
  /** delete the open reel's whole folder, after a confirm */
  onDeleteReel: () => void
  fps: Fps
  onFps: (f: Fps) => void
  clipCount: ClipCount
  onClipCount: (c: ClipCount) => void
  /** a video or a clip is open, so there is something to export */
  canExport: boolean
  exporting: ExportState & { running: boolean }
  onExport: () => void
  onStopExport: () => void
}

/** The window's own title bar: drag it to move the window. The left padding leaves room for the traffic lights. */
export function TitleBar(props: Props): React.JSX.Element {
  const {
    reel,
    reels,
    onOpenReel,
    onNewReel,
    onEmptyReel,
    onDeleteReel,
    fps,
    onFps,
    clipCount,
    onClipCount,
    canExport,
    exporting,
    onExport,
    onStopExport
  } = props
  return (
    <header className="titlebar-drag flex h-[52px] shrink-0 items-center gap-3 border-b bg-titlebar pr-3 pl-[84px]">
      <div className="flex items-center gap-2">
        <img src={logo} alt="" className="h-6 w-6" draggable={false} />
        <span className="whitespace-nowrap font-semibold text-lg tracking-tight">
          Clip<span className="text-primary">fora</span>
        </span>
      </div>
      <ReelPicker reel={reel} reels={reels} onOpen={onOpenReel} onNew={onNewReel} />
      <Button variant="outline" className="no-drag" onClick={onNewReel}>
        <Plus />
        New reel
      </Button>
      <Button
        variant="ghost"
        className="no-drag"
        onClick={onEmptyReel}
        disabled={exporting.running}
        title="Delete every video in this reel to free space: sources, AI clips, exports and references. The brief stays. Asks first."
      >
        <Eraser />
        <span className="sr-only xl:not-sr-only">Clean up</span>
      </Button>
      <Button
        variant="ghost"
        className="no-drag text-destructive hover:text-destructive"
        onClick={onDeleteReel}
        disabled={exporting.running}
        title="Delete this reel's whole folder: its videos, brief and prompt. Asks first."
      >
        <Trash2 />
        <span className="sr-only xl:not-sr-only">Delete reel</span>
      </Button>
      <div className="flex-1" />
      <span className="hidden shrink-0 rounded-full border border-input px-2 py-0.5 text-muted-foreground text-xs xl:inline">
        9:16 · 1080 × 1920
      </span>
      <ThemeSwitch />
      <ClipCountSwitch count={clipCount} onCount={onClipCount} disabled={exporting.running} />
      <FpsSwitch fps={fps} onFps={onFps} disabled={exporting.running} />
      {exporting.running ? (
        <div className="no-drag flex items-center gap-1">
          <Button className="tabular min-w-[132px] font-semibold" disabled aria-live="polite">
            <Loader2 className="animate-spin" />
            {exporting.stage === 'loudness' ? 'Measuring' : 'Exporting'}
            {exporting.items > 1 && ` ${exporting.item} of ${exporting.items}`}
            {exporting.stage === 'loudness' ? '…' : ` · ${Math.round(exporting.percent)}%`}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Stop the export"
            title="Stop"
            onClick={onStopExport}
          >
            <X />
          </Button>
        </div>
      ) : (
        <Button
          className="no-drag font-semibold"
          onClick={onExport}
          disabled={!canExport}
          title={
            canExport
              ? `Export at ${fps} fps into this reel's output folder`
              : 'Open a video or a clip to export'
          }
        >
          <Download />
          Export
        </Button>
      )}
    </header>
  )
}
