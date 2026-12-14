import { Loader2, Music2, Volume2 } from 'lucide-react'
import type * as React from 'react'
import { useState } from 'react'
import { DEFAULT_MUSIC, type Music, type Resource } from '../../../../shared/types'
import { Button } from '@renderer/components/ui/button'
import { Slider } from '@renderer/components/ui/slider'
import { Switch } from '@renderer/components/ui/switch'
import type { MusicState } from '@renderer/hooks/useMusic'

type Props = {
  music: Music | null
  /** the reel's imported audio files */
  songs: Resource[]
  state: MusicState
  onChange: (music: Music | null) => void
  /** pick a new song in a file dialog */
  onAdd: () => void
}

const ADD = 'add'
const minutes = (s: number): string =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** The song's start point. It is saved when the drag ends, since the preview renders the music again for it. */
function StartAt(props: {
  song: Resource
  start: number
  onStart: (s: number) => void
}): React.JSX.Element {
  const { song, start, onStart } = props
  const [length, setLength] = useState(0)
  const [drag, setDrag] = useState<number | null>(null)
  const at = drag ?? start
  return (
    <div className="flex items-center gap-2" title="Where in the song the clip starts">
      <span>Start</span>
      <Slider
        aria-label="Start point in the song"
        className="w-24"
        min={0}
        max={Math.max(1, Math.floor(length) - 1)}
        step={1}
        value={[at]}
        disabled={length <= 2}
        onValueChange={([v]) => setDrag(v)}
        onValueCommit={([v]) => {
          setDrag(null)
          onStart(v)
        }}
      />
      <span className="tabular w-8 font-mono">{minutes(at)}</span>
      {/* only read for its length */}
      <audio
        src={song.url}
        preload="metadata"
        onLoadedMetadata={(e) => setLength(e.currentTarget.duration)}
      />
    </div>
  )
}

/** Under the timeline: the song laid under the reel's clips, heard in the preview and mixed in by Export. */
export function MusicRow({ music, songs, state, onChange, onAdd }: Props): React.JSX.Element {
  const song = songs.find((s) => s.id === music?.id)
  const pick = (value: string): void => {
    if (value === ADD) onAdd()
    else onChange(value ? { ...(music ?? DEFAULT_MUSIC), id: value, start: 0 } : null)
  }
  return (
    <section
      aria-label="Music"
      className="flex h-11 shrink-0 items-center gap-4 border-t bg-panel px-3 text-muted-foreground text-xs"
    >
      <span className="flex shrink-0 items-center gap-2 font-semibold text-foreground">
        <Music2 className="h-3.5 w-3.5 text-primary" />
        Music
      </span>
      {songs.length === 0 ? (
        <Button variant="outline" size="sm" onClick={onAdd}>
          Add a song
        </Button>
      ) : (
        <select
          aria-label="Song"
          title={song?.name}
          value={song?.id ?? ''}
          onChange={(e) => pick(e.target.value)}
          className="h-7 w-44 min-w-24 truncate rounded-md border border-input bg-surface px-2 text-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="">No music</option>
          {songs.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          <option value={ADD}>Add a song…</option>
        </select>
      )}
      {music && song ? (
        <>
          <div className="flex items-center gap-2" title="Volume of the song">
            <Volume2 className="h-3.5 w-3.5" />
            <Slider
              aria-label="Music volume"
              className="w-24"
              min={0}
              max={100}
              step={1}
              value={[Math.round(music.volume * 100)]}
              onValueChange={([v]) => onChange({ ...music, volume: v / 100 })}
            />
            <span className="tabular w-8 font-mono">{Math.round(music.volume * 100)}%</span>
          </div>
          <StartAt
            key={song.id}
            song={song}
            start={music.start}
            onStart={(start) => onChange({ ...music, start })}
          />
          <label
            className="flex shrink-0 items-center gap-2"
            title="Turn the song down while the clip has sound"
          >
            <Switch
              checked={music.duck}
              onCheckedChange={(duck) => onChange({ ...music, duck })}
              aria-label="Lower the music under the voice"
            />
            Lower under voice
          </label>
          <label
            className="flex shrink-0 items-center gap-2"
            title="Fade the song out at the end of the clip"
          >
            <Switch
              checked={music.fade}
              onCheckedChange={(fade) => onChange({ ...music, fade })}
              aria-label="Fade the music out at the end"
            />
            Fade out
          </label>
          <span className="flex min-w-0 items-center gap-1.5">
            {state === 'preparing' && (
              <>
                <Loader2 className="h-3 w-3 shrink-0 animate-spin text-primary" />
                <span className="truncate">Preparing…</span>
              </>
            )}
            {state === 'long' && (
              <span className="truncate" title="Export still adds the music">
                Too long to preview, open a clip to hear it
              </span>
            )}
            {state === 'error' && (
              <span role="alert" className="truncate text-destructive">
                This song could not be played
              </span>
            )}
          </span>
        </>
      ) : (
        <span className="truncate">
          Plays under every clip of this reel and is mixed in on Export. Use only songs the campaign
          allows.
        </span>
      )}
    </section>
  )
}
