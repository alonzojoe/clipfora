import type * as React from 'react'
import { FPS_OPTIONS, type Fps } from '../../../../shared/types'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { cn } from '@renderer/lib/utils'

type Props = { fps: Fps; onFps: (f: Fps) => void; disabled?: boolean }

/** 30 · 60 · 120 for Export, saved across restarts. */
export function FpsSwitch({ fps, onFps, disabled }: Props): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          role="radiogroup"
          aria-label="Export frame rate"
          className="no-drag flex h-8 items-center gap-0.5 rounded-lg border border-input bg-surface-2 p-0.5"
        >
          {FPS_OPTIONS.map((f) => (
            // biome-ignore lint/a11y/useSemanticElements: three small buttons read better than native radios here
            <button
              key={f}
              type="button"
              role="radio"
              aria-checked={fps === f}
              aria-label={`${f} fps`}
              disabled={disabled}
              onClick={() => onFps(f)}
              className={cn(
                'tabular h-6 rounded-md px-2 font-medium text-muted-foreground text-xs transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-50',
                fps === f && 'bg-background text-foreground shadow-xs'
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </TooltipTrigger>
      <TooltipContent className="max-w-[260px]">
        Export frame rate. TikTok, Reels and Shorts play at most 60 fps; a 30 fps clip exported at
        120 repeats frames.
      </TooltipContent>
    </Tooltip>
  )
}
