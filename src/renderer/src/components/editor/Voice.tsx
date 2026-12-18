import { Loader2, Mic } from 'lucide-react'
import type * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { Voiceover } from '../../../../shared/types'
import { Button } from '@renderer/components/ui/button'
import { Textarea } from '@renderer/components/ui/textarea'
import { type Clock, useTime } from '@renderer/hooks/usePlayer'
import { fmtTime } from '@renderer/lib/format'
import { type Wave, waveOf } from '@renderer/lib/waveform'

/** Bars of 2 px with a 1 px gap, at most 90% of the height, as vfx Studio draws them. */
function draw(
  c: HTMLCanvasElement,
  wave: Wave,
  width: number,
  height: number,
  color: string
): void {
  const dpr = window.devicePixelRatio || 1
  c.width = Math.max(1, Math.floor(width * dpr))
  c.height = Math.floor(height * dpr)
  const g = c.getContext('2d')
  if (!g) return
  g.fillStyle = color
  const bars = Math.max(1, Math.floor(width / 3))
  for (let i = 0; i < bars; i++) {
    const a = Math.floor((i / bars) * wave.seconds * wave.rate)
    const b = Math.max(a + 1, Math.floor(((i + 1) / bars) * wave.seconds * wave.rate))
    let m = 0
    for (let k = a; k < b && k < wave.peaks.length; k++) m = Math.max(m, wave.peaks[k])
    const h = Math.max(1, Math.min(1, m * 1.4) * c.height * 0.9)
    g.fillRect(i * 3 * dpr, (c.height - h) / 2, 2 * dpr, h)
  }
}

/** One voiceover on the Voice track: as wide as the line is long, with its waveform and its words. */
export function VoiceBlock({ line, pps }: { line: Voiceover; pps: number }): React.JSX.Element {
  // its length and shape are read from the audio itself
  const [wave, setWave] = useState<Wave | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const width = Math.max(24, (wave?.seconds ?? 0) * pps)
  useEffect(() => {
    let live = true
    waveOf(line.url).then((w) => live && setWave(w))
    return () => {
      live = false
    }
  }, [line.url])
  useEffect(() => {
    const c = canvas.current
    if (c && wave) draw(c, wave, width, 34, getComputedStyle(c).color)
  }, [wave, width])
  return (
    <div
      title={`“${line.text}” at ${fmtTime(line.start)}`}
      className="absolute top-1 flex h-9 items-center overflow-hidden whitespace-nowrap rounded-md border border-track-voice/70 bg-track-voice/20 px-2 font-medium text-xs"
      style={{ left: line.start * pps, width }}
    >
      <canvas
        ref={canvas}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 text-track-voice/60"
        style={{ width, height: 34 }}
      />
      <span className="relative truncate">{line.text}</span>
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
