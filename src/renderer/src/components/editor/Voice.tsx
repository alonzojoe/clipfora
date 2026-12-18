import { Loader2, Mic } from 'lucide-react'
import type * as React from 'react'
import { useState } from 'react'
import type { Voiceover } from '../../../../shared/types'
import { Button } from '@renderer/components/ui/button'
import { Textarea } from '@renderer/components/ui/textarea'
import { type Clock, useTime } from '@renderer/hooks/usePlayer'
import { fmtTime } from '@renderer/lib/format'

/** One voiceover on the Voice track: as wide as the line is long, labelled with its words. */
export function VoiceBlock({ line, pps }: { line: Voiceover; pps: number }): React.JSX.Element {
  // its length is read from the audio itself
  const [seconds, setSeconds] = useState(0)
  return (
    <div
      title={`“${line.text}” at ${fmtTime(line.start)}`}
      className="absolute top-1 flex h-9 items-center overflow-hidden whitespace-nowrap rounded-md border border-track-voice/70 bg-track-voice/20 px-2 font-medium text-xs"
      style={{ left: line.start * pps, width: Math.max(24, seconds * pps) }}
    >
      <span className="truncate">{line.text}</span>
      <audio
        src={line.url}
        preload="metadata"
        onLoadedMetadata={(e) => setSeconds(e.currentTarget.duration)}
      />
    </div>
  )
}

/** "at 00:03.20": where the line will start, following the playhead. */
function At({ clock }: { clock: Clock }): React.JSX.Element {
  return <span className="tabular font-mono">at {fmtTime(useTime(clock))}</span>
}

type FormProps = {
  clock: Clock
  /** speak the line at the playhead; rejects with the reason when nothing was made */
  onMake: (text: string, start: number) => Promise<void>
  onClose: () => void
}

/** The line box: type what the voice says, see about what it costs, and make it at the playhead. */
export function LineForm({ clock, onMake, onClose }: FormProps): React.JSX.Element {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const chars = text.trim().length
  const make = (): void => {
    if (!chars || busy) return
    setBusy(true)
    setError(null)
    onMake(text, clock.get())
      .then(onClose, (e: Error) => setError(e.message))
      .finally(() => setBusy(false))
  }
  return (
    <div
      role="dialog"
      aria-label="New voiceover"
      className="absolute bottom-full left-3 z-40 mb-2 flex w-[400px] flex-col gap-2 rounded-xl border border-input bg-popover p-3 shadow-2xl"
    >
      <div className="flex items-center gap-2 font-semibold text-xs">
        <Mic className="h-3.5 w-3.5 text-track-voice" />
        New voiceover
        <span className="font-normal text-muted-foreground">
          <At clock={clock} />
        </span>
      </div>
      <Textarea
        autoFocus
        rows={3}
        value={text}
        maxLength={1000}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            make()
          }
          if (e.key === 'Escape') onClose()
        }}
        aria-label="What the voice says"
        placeholder="What the voice says, such as: Wait for the end of this one"
        className="resize-none bg-surface text-sm"
      />
      {error && (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground text-xs">
          {chars > 0 ? `About ${chars} ElevenLabs credits` : 'One credit for about each letter'}
        </span>
        <div className="flex-1" />
        <Button variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button size="sm" disabled={!chars || busy} onClick={make}>
          {busy && <Loader2 className="animate-spin" />}
          {busy ? 'Making…' : 'Make'}
        </Button>
      </div>
    </div>
  )
}
