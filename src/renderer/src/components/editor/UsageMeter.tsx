import { AudioLines, type LucideIcon, Sparkle } from 'lucide-react'
import type * as React from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { useCredits } from '@renderer/hooks/useCredits'
import { useUsage } from '@renderer/hooks/useUsage'
import { claudeMeter, creditsMeter, type Meter, type Tone } from '@renderer/lib/usage'
import { cn } from '@renderer/lib/utils'

/** Fill colour by what is left: plenty, under 25%, under 10%. */
const FILL: Record<Tone, string> = {
  ok: 'bg-primary',
  low: 'bg-amber-500 dark:bg-amber-400',
  out: 'bg-red-600 dark:bg-red-500'
}

type Props = {
  /** what the bar measures, such as "Claude plan" */
  name: string
  icon: LucideIcon
  iconClass: string
  meter: Meter
  busy: boolean
  onCheck: () => void
}

/** What is left of one limit, as an icon and a bar. The numbers are in the tooltip; click to check again. */
export function MeterBar({
  name,
  icon: Icon,
  iconClass,
  meter,
  busy,
  onCheck
}: Props): React.JSX.Element {
  const left = meter.leftPct
  const lines = busy && left === null ? [meter.lines[0], 'Checking…'] : meter.lines
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onCheck}
          disabled={busy}
          aria-label={`${name}: ${left === null ? 'unknown' : `${Math.round(left)}% left`}. Check again`}
          className="flex h-7 items-center gap-1.5 rounded-md border border-input bg-surface-2 px-2 hover:bg-surface-3 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-wait"
        >
          <Icon
            aria-hidden="true"
            className={cn(
              'h-3.5 w-3.5 shrink-0',
              iconClass,
              left === null && !busy && 'opacity-40',
              busy && 'animate-pulse'
            )}
          />
          <span
            role="meter"
            aria-label={`${name} left`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={left === null ? undefined : Math.round(left)}
            className={cn(
              'relative h-1.5 w-12 overflow-hidden rounded-full bg-foreground/15',
              left === null && 'bg-transparent outline-1 outline-border outline-dashed'
            )}
          >
            {left !== null && (
              <span
                className={cn(
                  'absolute inset-y-0 left-0 rounded-full transition-[width] duration-500',
                  FILL[meter.tone]
                )}
                style={{ width: `${Math.max(left, 3)}%` }}
              />
            )}
          </span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="whitespace-nowrap py-1.5 leading-relaxed">
        {lines.map((l, i) => (
          <div key={l} className={i === 0 ? 'font-semibold' : undefined}>
            {l}
          </div>
        ))}
        {!busy && <div className="opacity-60">Click to check again</div>}
      </TooltipContent>
    </Tooltip>
  )
}

/** How much of the Claude plan is left. */
export function UsageMeter(): React.JSX.Element {
  const { usage, left, busy, refresh } = useUsage()
  return (
    <MeterBar
      name="Claude plan"
      icon={Sparkle}
      iconClass="text-[#d97757]"
      meter={claudeMeter(usage, undefined, left)}
      busy={busy}
      onCheck={refresh}
    />
  )
}

/** How many ElevenLabs credits are left this month. */
export function CreditsMeter(): React.JSX.Element {
  const { credits, busy, refresh } = useCredits()
  return (
    <MeterBar
      name="ElevenLabs credits"
      icon={AudioLines}
      iconClass="text-foreground"
      meter={creditsMeter(credits)}
      busy={busy}
      onCheck={refresh}
    />
  )
}
