import type * as React from 'react'
import { AGENT_MODES, type AgentMode } from '../../../../shared/types'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { useAgentMode } from '@renderer/hooks/useAgentMode'
import { cn } from '@renderer/lib/utils'

const MODES = Object.keys(AGENT_MODES) as AgentMode[]

/** Light · Standard · Best: how much of the Claude plan each agent request may use. */
export function AgentModeSwitch({ disabled }: { disabled?: boolean }): React.JSX.Element {
  const { mode, setMode } = useAgentMode()
  return (
    <div
      role="radiogroup"
      aria-label="Agent mode"
      className="flex h-7 items-center gap-0.5 rounded-lg border border-input bg-surface-2 p-0.5"
    >
      {MODES.map((m) => (
        <Tooltip key={m}>
          <TooltipTrigger asChild>
            {/* biome-ignore lint/a11y/useSemanticElements: three small buttons read better than native radios here */}
            <button
              type="button"
              role="radio"
              aria-checked={mode === m}
              aria-label={`${AGENT_MODES[m].label}: ${AGENT_MODES[m].note}`}
              disabled={disabled}
              onClick={() => setMode(m)}
              className={cn(
                'h-6 rounded-md px-2 font-medium text-muted-foreground text-xs transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-50',
                mode === m && 'bg-background text-foreground shadow-xs'
              )}
            >
              {AGENT_MODES[m].label}
            </button>
          </TooltipTrigger>
          <TooltipContent>{AGENT_MODES[m].note}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}
