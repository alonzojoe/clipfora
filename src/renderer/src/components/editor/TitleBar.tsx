import { Plus } from 'lucide-react'
import type * as React from 'react'
import logo from '@renderer/assets/logo.svg'
import { Button } from '@renderer/components/ui/button'
import type { Fps, ReelSummary } from '../../../../shared/types'
import { FpsSwitch } from './FpsSwitch'
import { ReelPicker } from './ReelPicker'
import { ThemeSwitch } from './ThemeSwitch'

type Props = {
  reel: string | null
  reels: ReelSummary[]
  onOpenReel: (name: string) => void
  onNewReel: () => void
  onImport: () => void
  fps: Fps
  onFps: (f: Fps) => void
}

/** The window's own title bar: drag it to move the window. The left padding leaves room for the traffic lights. */
export function TitleBar(props: Props): React.JSX.Element {
  const { reel, reels, onOpenReel, onNewReel, onImport, fps, onFps } = props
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
      <div className="flex-1" />
      <span className="rounded-full border border-input px-2 py-0.5 text-muted-foreground text-xs">
        9:16 · 1080 × 1920
      </span>
      <ThemeSwitch />
      <FpsSwitch fps={fps} onFps={onFps} />
      <Button className="no-drag font-semibold" onClick={onImport}>
        <Plus />
        Import
      </Button>
    </header>
  )
}
