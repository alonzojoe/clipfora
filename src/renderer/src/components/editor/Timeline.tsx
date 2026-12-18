import { Captions, Loader2, Minus, Plus, Send, X } from 'lucide-react'
import type * as React from 'react'
import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import type { Caption } from '../../../../shared/srt'
import type { Clip, Resource, Voiceover } from '../../../../shared/types'
import { Button } from '@renderer/components/ui/button'
import { Slider } from '@renderer/components/ui/slider'
import { type Clock, useTime } from '@renderer/hooks/usePlayer'
import type { Transcribing } from '@renderer/hooks/useTranscript'
import { clamp, fmtTime } from '@renderer/lib/format'
import { inView } from '@renderer/lib/inView'
import { snap } from '@renderer/lib/snap'
import { cn } from '@renderer/lib/utils'
import { ZOOM, zoomRange } from '@renderer/lib/zoom'
import { CreditsMeter, UsageMeter } from './UsageMeter'
import { LineForm, VoiceBlock } from './Voice'

const HEADER = 120
const RULER = 24
const PAD = 24
/** seconds between ruler ticks: the first one that leaves at least 64px between labels is used */
const STEPS = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600]

type Props = {
  /** the open video or audio file, or null */
  resource: Resource | null
  /** what the open file is, named on its track: a reference video is not footage to clip */
  trackName?: string
  /** the playhead: only <Playhead> subscribes, so the ruler does not re-render while playing */
  clock: Clock
  duration: number
  onSeek: (t: number) => void
  /** finished clips cut from the open file, drawn where they sit in it */
  clips: Clip[]
  /** open a finished clip in the preview */
  onOpenClip: (id: string) => void
  /** what is said where in the open file, empty until it is transcribed */
  captions: Caption[]
  /** the open file is an imported one without a transcript yet */
  canTranscribe: boolean
  transcribing: Transcribing
  onTranscribe: () => void
  onStopTranscribe: () => void
  /** hand a marked range to the clipping prompt */
  /** hand a marked range to the prompt; left out for a reference video, which is never cut */
  onUseRange?: (r: Range) => void
  /** the open clip's voiceovers, in the order they start */
  voiceovers: Voiceover[]
  /** speak a line at `start` seconds; left out when the open file cannot get voiceovers */
  onMakeVoiceover?: (text: string, start: number) => Promise<void>
  onMoveVoiceover: (id: string, start: number) => void
  onDeleteVoiceover: (id: string) => void
}

/** A stretch of the open file marked on the clips track: a new clip, or a new length for the clip `clipId`. */
export type Range = { clipId: string | null; start: number; end: number }

/** The shortest range a drag makes, in seconds; anything shorter counts as a click. */
const MIN_RANGE = 0.5

/** `base` with one edge at `t`, kept inside the file and at least MIN_RANGE long. */
const moveEdge = (base: Range, edge: 'start' | 'end', t: number, duration: number): Range =>
  edge === 'start'
    ? { ...base, start: clamp(t, 0, base.end - MIN_RANGE) }
    : { ...base, end: clamp(t, base.start + MIN_RANGE, duration) }

const label = (s: number, long: boolean): string =>
  long ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `${s}s`

/** The playhead line. It reports where it is, so the timeline can keep it in view while playing and after jumps. */
function Playhead(props: {
  clock: Clock
  pps: number
  onMove: (x: number) => void
}): React.JSX.Element {
  const { clock, pps, onMove } = props
  const time = useTime(clock)
  const x = HEADER + time * pps
  useEffect(() => onMove(x), [x, onMove])
  return (
    <div
      className="pointer-events-none absolute top-0 bottom-0 z-30 w-0.5 bg-primary"
      style={{ left: x - 1 }}
      aria-hidden="true"
    >
      <span className="-left-[6px] absolute top-0 h-3 w-3.5 rounded-t-sm rounded-b-md bg-primary" />
    </div>
  )
}

/**
 * A draggable edge of a range. Arrow keys move it by a tenth of a second, or a full second with Shift.
 * `x` is where it sits on the track, in pixels.
 */
function Handle(props: {
  x: number
  at: number
  max: number
  label: string
  className?: string
  onDrag: (e: React.PointerEvent) => void
  onNudge: (by: number) => void
}): React.JSX.Element {
  const { x, at, max, label, className, onDrag, onNudge } = props
  return (
    // biome-ignore lint/a11y/useSemanticElements: an input range cannot sit on the track as a drag handle
    <span
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max * 100) / 100}
      aria-valuenow={Math.round(at * 100) / 100}
      aria-valuetext={fmtTime(at)}
      title={label}
      onPointerDown={onDrag}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        onNudge((e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 0.1))
      }}
      className={cn(
        'absolute top-1 z-20 h-9 w-2 cursor-ew-resize rounded-sm bg-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
        className
      )}
      style={{ left: x - 4 }}
    />
  )
}

/** Both edges of a range, as handles. */
function Edges(props: {
  base: Range
  /** what the edges belong to, for their labels */
  name: string
  pps: number
  duration: number
  className?: string
  onDrag: (e: React.PointerEvent, base: Range, edge: 'start' | 'end') => void
  onChange: (r: Range) => void
}): React.JSX.Element {
  const { base, name, pps, duration, className, onDrag, onChange } = props
  return (
    <>
      {(['start', 'end'] as const).map((edge) => (
        <Handle
          key={edge}
          x={base[edge] * pps}
          at={base[edge]}
          max={duration}
          label={`${edge === 'start' ? 'Start' : 'End'} of ${name}`}
          className={className}
          onDrag={(e) => onDrag(e, base, edge)}
          onNudge={(by) => onChange(moveEdge(base, edge, base[edge] + by, duration))}
        />
      ))}
    </>
  )
}

/** The name at the left of a track. It stays put while the timeline scrolls sideways. */
function TrackHeader({ name, dot }: { name: string; dot: string }): React.JSX.Element {
  return (
    <div
      className="sticky left-0 z-10 flex shrink-0 items-center gap-2 border-subtle border-r bg-panel px-3 font-medium"
      style={{ width: HEADER }}
    >
      <span className={`h-2 w-2 rounded-sm ${dot}`} />
      {name}
    </div>
  )
}

/** Bottom panel: the open file on a time ruler. Click or drag the ruler to scrub. Zoom is in pixels per second, as in vfx Studio. */
export const Timeline = memo(function Timeline(props: Props): React.JSX.Element {
  const { resource, clock, duration, onSeek, clips, onOpenClip, captions, trackName } = props
  const { canTranscribe, transcribing, onTranscribe, onStopTranscribe, onUseRange } = props
  const [zoom, setZoom] = useState(ZOOM.start)
  const [range, setRange] = useState<Range | null>(null)
  // the line box's words while it is open, null while it is closed
  const [lineText, setLineText] = useState<string | null>(null)
  const [viewW, setViewW] = useState(0)
  // how far it is scrolled, in whole screens: only the screens around it are drawn
  const [screen, setScreen] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)
  const keepInView = useCallback((x: number): void => {
    const el = scroller.current
    if (!el) return
    if (x > el.scrollLeft + el.clientWidth - 80 || x < el.scrollLeft + HEADER)
      el.scrollLeft = Math.max(0, x - HEADER - 40)
  }, [])

  useLayoutEffect(() => {
    const el = scroller.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setViewW(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const lane = Math.max(1, viewW - HEADER)
  const [minPps, maxPps] = zoomRange(duration, Math.max(1, lane - PAD))
  const pps = duration > 0 ? clamp(zoom, minPps, maxPps) : 0
  const width = Math.max(lane, duration * pps + PAD)

  // a long video has thousands of ruler marks and captions, and drawing them all made zooming slow
  const from = pps > 0 ? ((screen - 0.5) * viewW) / pps : 0
  const to = pps > 0 ? ((screen + 2.5) * viewW) / pps : 0
  const ticks = useMemo(() => {
    if (pps <= 0) return []
    const step = STEPS.find((s) => s * pps >= 64) ?? STEPS[STEPS.length - 1]
    const out: number[] = []
    const end = Math.min(duration, to) + 0.001
    for (let s = Math.max(0, Math.floor(from / step) * step); s <= end; s += step)
      out.push(Math.round(s * 100) / 100)
    return out
  }, [pps, duration, from, to])
  const shown = useMemo(
    () => (pps > 0 ? inView(captions, from, to, 3 / pps) : []),
    [captions, pps, from, to]
  )

  const timeAt = (clientX: number): number => {
    const el = scroller.current
    if (!el || pps <= 0) return 0
    const x = clientX - el.getBoundingClientRect().left + el.scrollLeft - HEADER
    return clamp(x / pps, 0, duration)
  }

  const scrub = (e: React.PointerEvent): void => {
    if (e.button !== 0 || duration <= 0) return
    onSeek(timeAt(e.clientX))
    const move = (ev: PointerEvent): void => onSeek(timeAt(ev.clientX))
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  // range edges land on caption boundaries (sentence breaks) when one is within 8px; Option drags freely
  const breaks = useMemo(() => captions.flatMap((c) => [c.start, c.end]), [captions])
  const snapped = (t: number, free: boolean): number =>
    free || pps <= 0 ? t : snap(t, breaks, 8 / pps)

  // drag on the empty clips track to mark a new clip; a plain click still jumps there
  const mark = (e: React.PointerEvent): void => {
    if (e.button !== 0 || duration <= 0) return
    const from = timeAt(e.clientX)
    let marked = false
    const move = (ev: PointerEvent): void => {
      const to = timeAt(ev.clientX)
      if (!marked && Math.abs(to - from) < MIN_RANGE) return
      marked = true
      const a = snapped(Math.min(from, to), ev.altKey)
      const b = snapped(Math.max(from, to), ev.altKey)
      if (b - a >= MIN_RANGE) setRange({ clipId: null, start: a, end: b })
    }
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      if (!marked) onSeek(from)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const dragEdge = (e: React.PointerEvent, base: Range, edge: 'start' | 'end'): void => {
    e.stopPropagation()
    if (e.button !== 0) return
    setRange(base)
    const move = (ev: PointerEvent): void =>
      setRange(moveEdge(base, edge, snapped(timeAt(ev.clientX), ev.altKey), duration))
    const up = (): void => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return (
    <section
      aria-label="Timeline"
      className="relative flex h-[278px] shrink-0 flex-col border-t bg-panel"
    >
      {lineText !== null && props.onMakeVoiceover && (
        <LineForm
          initial={lineText}
          clock={clock}
          onMake={props.onMakeVoiceover}
          onClose={() => setLineText(null)}
        />
      )}
      <div className="flex h-10 shrink-0 items-center gap-2 border-subtle border-b px-3">
        <span className="font-semibold text-xs">Timeline</span>
        {transcribing.percent !== null ? (
          <span className="flex items-center gap-1.5 text-muted-foreground text-xs">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
            Transcribing {Math.round(transcribing.percent)}%
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Stop transcribing"
              title="Stop"
              onClick={onStopTranscribe}
            >
              <X />
            </Button>
          </span>
        ) : (
          canTranscribe && (
            <Button variant="outline" size="sm" onClick={onTranscribe}>
              <Captions />
              Transcribe
            </Button>
          )
        )}
        {transcribing.error && (
          <span
            role="alert"
            title={transcribing.error}
            className="min-w-0 truncate text-destructive text-xs"
          >
            {transcribing.error}
          </span>
        )}
        <div className="flex-1" />
        {range && onUseRange && (
          <span className="flex items-center gap-1.5 text-xs">
            <span className="tabular font-mono">
              {fmtTime(range.start)} → {fmtTime(range.end)}
            </span>
            <span className="text-muted-foreground">{(range.end - range.start).toFixed(1)} s</span>
            <Button
              size="sm"
              onClick={() => {
                onUseRange(range)
                setRange(null)
              }}
            >
              <Send />
              {range.clipId ? 'Remake in prompt' : 'Use in prompt'}
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Clear the marked range"
              title="Clear"
              onClick={() => setRange(null)}
            >
              <X />
            </Button>
            <span className="mx-1 h-4 w-px bg-border" />
          </span>
        )}
        <CreditsMeter />
        <UsageMeter />
        <span className="mx-1 h-4 w-px bg-border" />
        <span className="text-muted-foreground text-xs">Zoom</span>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Zoom out"
          disabled={duration <= 0}
          onClick={() => setZoom((z) => clamp(z, minPps, maxPps) / ZOOM.step)}
        >
          <Minus />
        </Button>
        <Slider
          aria-label="Zoom"
          className="w-28"
          min={minPps}
          max={maxPps}
          step={1}
          value={[pps]}
          disabled={duration <= 0}
          onValueChange={([v]) => setZoom(v)}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Zoom in"
          disabled={duration <= 0}
          onClick={() => setZoom((z) => clamp(z, minPps, maxPps) * ZOOM.step)}
        >
          <Plus />
        </Button>
      </div>

      <div
        ref={scroller}
        onScroll={(e) => setScreen(Math.floor(e.currentTarget.scrollLeft / Math.max(1, viewW)))}
        className="relative min-h-0 flex-1 overflow-auto"
      >
        <div className="relative h-full" style={{ width: width + HEADER }}>
          <div
            className="sticky top-0 z-20 flex border-subtle border-b bg-panel"
            style={{ height: RULER }}
          >
            <div
              className="sticky left-0 z-10 shrink-0 border-subtle border-r bg-panel"
              style={{ width: HEADER }}
            />
            <div className="relative cursor-col-resize" style={{ width }} onPointerDown={scrub}>
              {ticks.map((s) => (
                <span
                  key={s}
                  className="absolute top-0 h-full border-border border-l pl-1 font-mono text-[11px] text-muted-foreground leading-6"
                  style={{ left: s * pps }}
                >
                  {label(s, duration >= 60)}
                </span>
              ))}
            </div>
          </div>

          <div className="flex h-11 border-subtle border-b">
            <TrackHeader name={trackName ?? 'Source'} dot="bg-brand-blue" />
            <div className="relative" style={{ width }} onPointerDown={scrub}>
              {resource && duration > 0 ? (
                <div
                  title={resource.name}
                  className="absolute top-1 flex h-9 items-center overflow-hidden whitespace-nowrap rounded-md border border-brand-blue/40 bg-track-source px-2 font-medium text-xs"
                  style={{ left: 0, width: Math.max(3, duration * pps) }}
                >
                  <span className="truncate">{resource.name}</span>
                </div>
              ) : (
                <span className="absolute inset-0 flex items-center px-3 text-muted-foreground text-xs">
                  Open a video or audio file to see it here
                </span>
              )}
            </div>
          </div>

          <div className="flex h-11 border-subtle border-b">
            <TrackHeader name="Captions" dot="bg-muted-foreground" />
            <div className="relative" style={{ width }} onPointerDown={scrub}>
              {captions.length === 0 && (
                <span className="absolute inset-0 flex items-center px-3 text-muted-foreground text-xs">
                  {resource
                    ? 'Transcribe this file to see what is said where'
                    : 'Captions show up here'}
                </span>
              )}
              {duration > 0 &&
                shown.map((c) => (
                  <button
                    key={`${c.start}-${c.end}`}
                    type="button"
                    title={c.text}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => onSeek(c.start)}
                    className="absolute top-1 flex h-9 items-center overflow-hidden whitespace-nowrap rounded-md border border-border bg-secondary px-1.5 text-left text-xs hover:border-primary/60 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
                    style={{ left: c.start * pps, width: Math.max(3, (c.end - c.start) * pps) }}
                  >
                    <span className="truncate">{c.text}</span>
                  </button>
                ))}
            </div>
          </div>

          <div className="flex h-11 border-subtle border-b">
            <TrackHeader name="Clips" dot="bg-primary" />
            <div className="relative cursor-crosshair" style={{ width }} onPointerDown={mark}>
              {clips.length === 0 && !range && (
                <span className="pointer-events-none absolute inset-0 flex items-center px-3 text-muted-foreground text-xs">
                  Drag here to mark a new clip. Finished clips show up here too.
                </span>
              )}
              {range && duration > 0 && (
                <div
                  className="pointer-events-none absolute top-1 z-10 flex h-9 items-center overflow-hidden whitespace-nowrap rounded-md border border-primary border-dashed bg-primary/10 px-2 font-medium text-xs"
                  style={{
                    left: range.start * pps,
                    width: Math.max(6, (range.end - range.start) * pps)
                  }}
                >
                  <span className="truncate">
                    {range.clipId
                      ? `Trim · ${clips.find((c) => c.id === range.clipId)?.title ?? ''}`
                      : 'New clip'}
                  </span>
                </div>
              )}
              {range && duration > 0 && (
                <Edges
                  base={range}
                  name="the range"
                  pps={pps}
                  duration={duration}
                  onDrag={dragEdge}
                  onChange={setRange}
                />
              )}
              {duration > 0 &&
                clips
                  // the clip being trimmed is drawn as the range instead
                  .filter((c) => c.id !== range?.clipId)
                  .map((c) => (
                    <Fragment key={c.id}>
                      <button
                        type="button"
                        title={`${c.title} · click to jump here, double-click to open the clip`}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => onSeek(c.start)}
                        onDoubleClick={() => onOpenClip(c.id)}
                        className="absolute top-1 flex h-9 items-center overflow-hidden whitespace-nowrap rounded-md border border-primary/60 bg-primary/20 px-2 text-left font-medium text-xs hover:bg-primary/30 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
                        style={{ left: c.start * pps, width: Math.max(6, (c.end - c.start) * pps) }}
                      >
                        <span className="truncate">{c.title}</span>
                      </button>
                      <Edges
                        base={{ clipId: c.id, start: c.start, end: c.end }}
                        name={c.title}
                        pps={pps}
                        duration={duration}
                        className="bg-primary/40 hover:bg-primary"
                        onDrag={dragEdge}
                        onChange={setRange}
                      />
                    </Fragment>
                  ))}
            </div>
          </div>

          <div className="flex h-11 border-subtle border-b">
            <div
              className="sticky left-0 z-10 flex shrink-0 items-center gap-2 border-subtle border-r bg-panel pr-1 pl-3 font-medium"
              style={{ width: HEADER }}
            >
              <span className="h-2 w-2 rounded-sm bg-track-voice" />
              Voice
              {props.onMakeVoiceover && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="ml-auto h-6 w-6"
                  aria-label="New voiceover at the playhead"
                  title="New voiceover at the playhead"
                  onClick={() => setLineText((t) => (t === null ? '' : null))}
                >
                  <Plus />
                </Button>
              )}
            </div>
            <div className="relative" style={{ width }} onPointerDown={scrub}>
              {props.voiceovers.length === 0 && (
                <span className="pointer-events-none absolute inset-0 flex items-center px-3 text-muted-foreground text-xs">
                  {props.onMakeVoiceover
                    ? 'Press + to have an ElevenLabs voice say a line at the playhead'
                    : 'Open a clip to add a voiceover'}
                </span>
              )}
              {duration > 0 &&
                props.voiceovers.map((l) => (
                  <VoiceBlock
                    key={l.id}
                    line={l}
                    pps={pps}
                    max={duration}
                    onSeek={onSeek}
                    onMove={(start) => props.onMoveVoiceover(l.id, start)}
                    onDelete={() => {
                      props.onDeleteVoiceover(l.id)
                      setLineText(l.text)
                    }}
                  />
                ))}
            </div>
          </div>

          {duration > 0 && <Playhead clock={clock} pps={pps} onMove={keepInView} />}
        </div>
      </div>
    </section>
  )
})
