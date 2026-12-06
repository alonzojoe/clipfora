import type * as React from 'react'
import { CLIP_COUNTS, type ClipCount } from '../../../../shared/types'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { cn } from '@renderer/lib/utils'

type Props = { count: ClipCount; onCount: (c: ClipCount) => void; disabled?: boolean }

/** 1 to 5: how many clips the agent makes from one long video, and Export renders together. Saved across restarts. */
export function ClipCountSwitch({ count, onCount, disabled }: Props): React.JSX.Element {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          role="radiogroup"
          aria-label="Clips per video"
          className="no-drag flex h-8 items-center gap-0.5 rounded-lg border border-input bg-surface-2 p-0.5"
        >
          <span className="px-1.5 text-muted-foreground text-xs">Clips</span>
          {CLIP_COUNTS.map((c) => (
            // biome-ignore lint/a11y/useSemanticElements: five small buttons read better than native radios here
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={count === c}
              aria-label={`${c} ${c === 1 ? 'clip' : 'clips'}`}
              disabled={disabled}
              onClick={() => onCount(c)}
              className={cn(
                'tabular h-6 w-6 rounded-md font-medium text-muted-foreground text-xs transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-50',
                count === c && 'bg-background text-foreground shadow-xs'
              )}
            >
              {c}
            </button>
          ))}
        </div>
      </TooltipTrigger>
      <TooltipContent className="max-w-[260px]">
        How many clips to make from one long video. With the long video open, Export renders that
        many of its newest clips, each as its own optimized file.
      </TooltipContent>
    </Tooltip>
  )
}
