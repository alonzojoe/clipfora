import { useCallback, useEffect, useState } from 'react'
import type { AgentMode } from '../../../shared/types'

/** The clipping agent's mode, saved by the main process; it sets the model and effort of every request. */
export function useAgentMode(): { mode: AgentMode; setMode: (m: AgentMode) => void } {
  const [mode, setState] = useState<AgentMode>('standard')
  useEffect(() => {
    window.api.getAgentMode().then(setState)
  }, [])
  const setMode = useCallback((m: AgentMode) => {
    window.api.setAgentMode(m).then(setState)
  }, [])
  return { mode, setMode }
}
