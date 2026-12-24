import type * as React from 'react'
import { clipSet } from '../../shared/clipSet'
import { type Clip, MUSIC_PREVIEW_MAX, type Resource, type Voiceover } from '../../shared/types'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChatPanel } from '@renderer/components/editor/ChatPanel'
import { PostKitPanel } from '@renderer/components/editor/PostKitPanel'
import { ClipRail } from '@renderer/components/editor/ClipRail'
import { MusicRow } from '@renderer/components/editor/MusicRow'
import { Preview } from '@renderer/components/editor/Preview'
import { ResourceBin } from '@renderer/components/editor/ResourceBin'
import { type Range, Timeline } from '@renderer/components/editor/Timeline'
import { TitleBar } from '@renderer/components/editor/TitleBar'
import { TooltipProvider } from '@renderer/components/ui/tooltip'
import { ExportBar } from '@renderer/components/editor/ExportBar'
import { useExport } from '@renderer/hooks/useExport'
import { useFps } from '@renderer/hooks/useFps'
import { useClipCount } from '@renderer/hooks/useClipCount'
import { useMusic } from '@renderer/hooks/useMusic'
import { usePostKit } from '@renderer/hooks/usePostKit'
import { useVoiceovers } from '@renderer/hooks/useVoiceovers'
import { usePlayer } from '@renderer/hooks/usePlayer'
import { useTranscript } from '@renderer/hooks/useTranscript'
import { useWorkspace } from '@renderer/hooks/useWorkspace'

const NO_CLIPS: Clip[] = []
const NO_LINES: Voiceover[] = []

export default function App(): React.JSX.Element {
  const ws = useWorkspace()
  const { fps, setFps } = useFps()
  const [fill, setFill] = useState(true)
  // what the last Clean up reel freed, shown on the export's done line until it closes
  const [freed, setFreed] = useState<number | null>(null)
  const resources = ws.workspace?.resources ?? []
  const reel = ws.workspace?.reel ?? ''
  const { count: clipCount, setCount: setClipCount } = useClipCount(reel)
  // the open item is saved per reel, so the preview comes back after the app closes or crashes
  const [picked, setPicked] = useState<{ reel: string; id: string | null }>({ reel: '', id: null })
  const selectedId =
    picked.reel === reel ? picked.id : reel ? localStorage.getItem(`clipfora:open:${reel}`) : null
  // Play all: the clip it has reached. Opening anything else ends it.
  const [playAllId, setPlayAllId] = useState<string | null>(null)
  const setSelectedId = useCallback(
    (id: string | null): void => {
      setPlayAllId(null)
      setPicked({ reel, id })
      if (reel && id) localStorage.setItem(`clipfora:open:${reel}`, id)
    },
    [reel]
  )
  const clips = ws.workspace?.clips ?? NO_CLIPS
  // a finished clip, or an export, opens in the preview like any other video
  const clip =
    clips.find((c) => c.id === selectedId) ??
    ws.workspace?.exports.find((c) => c.id === selectedId) ??
    ws.workspace?.reference.find((c) => c.id === selectedId)
  // kept between renders, like the other values the preview and the timeline get: typing a prompt must not redraw them
  const asResource = useMemo<Resource | null>(
    () =>
      clip
        ? {
            id: clip.id,
            path: clip.path,
            name: clip.name,
            kind: 'video',
            size: clip.size,
            url: clip.url,
            missing: false,
            transcript: null
          }
        : null,
    [clip]
  )
  // nothing picked yet (or the picked file was removed): show the first one
  const selected = asResource ?? resources.find((r) => r.id === selectedId) ?? resources[0] ?? null
  // on the timeline of a source: the clips that were cut from it
  const sourcePath = clip ? undefined : selected?.path
  const cuts = useMemo(() => clips.filter((c) => c.source === sourcePath), [clips, sourcePath])
  // the clips to watch together with the open video, in the rail beside the preview
  const set = clipSet(selected?.path ?? null, clips, ws.workspace?.exports ?? [])
  const playable = selected && !selected.missing && selected.kind !== 'image' ? selected : null
  // a reference video is a style to copy, never footage: it gets no range to cut and is not the agent's open video
  const isReference = ws.workspace?.reference.some((r) => r.id === selectedId) ?? false
  // a finished clip or an imported video gets voiceovers; an export or a reference video does not
  const canVoice = playable?.kind === 'video' && (!clip || clips.some((c) => c.id === clip.id))
  const voiceovers = (playable && ws.workspace?.voiceovers[playable.path]) || NO_LINES
  const voiceId = playable?.id
  const { makeVoiceover: make } = ws
  const makeVoiceover = useCallback(
    (text: string, start: number) => make(voiceId ?? '', text, start),
    [make, voiceId]
  )

  // open the clip before or after the open one; from the long video, the last or the first
  const at = set.findIndex((c) => c.id === selected?.id)
  const prevId = (at === -1 ? set.at(-1) : set[at - 1])?.id
  const nextId = set[at + 1]?.id

  const { video, clock, playing, duration, seek, toggle } = usePlayer(playable?.url ?? null)
  const transcript = useTranscript(playable, ws.reload)
  const exporter = useExport(ws.reload)

  // the music layer is heard on what Export would add it to: a clip, or a video with no clips cut from it yet
  const isExport = ws.workspace?.exports.some((e) => e.id === selectedId) ?? false
  const scored = playable?.kind === 'video' && !isExport && !isReference && cuts.length === 0
  const music = ws.workspace?.music ?? null
  const tooLong = scored && duration > MUSIC_PREVIEW_MAX
  const previewed = useMusic(
    video,
    scored && duration > 0 && !tooLong ? playable : null,
    music,
    voiceovers
  )
  useVoiceovers(video, voiceovers)
  // a clip or an export may have a post kit; an agent run that ends reloads the workspace, and with it the kit
  const postKit = usePostKit(clip && !isReference ? clip.id : null, ws.workspace)
  const musicState = tooLong ? 'long' : previewed

  const playingAll = playAllId !== null && playAllId === selected?.id
  const playClip = (id: string): void => {
    setSelectedId(id)
    setPlayAllId(id)
  }
  const onPlayAll = (): void => {
    if (playingAll) {
      setPlayAllId(null)
      if (playing) toggle()
      return
    }
    playClip(set[0].id)
    // already open, so it does not load again and start by itself
    if (at === 0) {
      seek(0)
      if (!playing) toggle()
    }
  }
  const onEnded = useCallback((): void => {
    if (!playingAll) return
    if (nextId) setSelectedId(nextId)
    setPlayAllId(nextId ?? null)
  }, [playingAll, nextId, setSelectedId])

  // a range marked on the timeline becomes an instruction in the prompt box, for the user to check and send
  const { setPrompt } = ws
  const rangeToPrompt = useCallback(
    (r: Range): void => {
      const span = `start ${r.start.toFixed(2)} s and end ${r.end.toFixed(2)} s`
      const trimmed = clips.find((c) => c.id === r.clipId)
      setPrompt(
        trimmed
          ? `Remake ${trimmed.name} with ${span} in its source. Keep its captions, hook title and style.`
          : `Cut one clip from the open video with ${span}. Add word captions.`
      )
    },
    [clips, setPrompt]
  )

  // clips ticked in the Clips tab become a join instruction in the prompt box, in the order they were ticked
  const joinToPrompt = (picked: Clip[]): void =>
    ws.setPrompt(
      `Join these clips into one video, in this order:\n${picked.map((c) => `- ${c.path}`).join('\n')}`
    )

  // when the agent finishes, the newest clip it made opens in the preview, as vfx Studio shows a new reel
  useEffect(
    () =>
      window.api.onChat((e) => {
        const newest = e.type === 'clips' ? e.ids.at(-1) : undefined
        if (e.type !== 'clips' || !newest) return
        // under the reel's name after the run: it may just have been renamed, or another reel may be open by now
        localStorage.setItem(`clipfora:open:${e.reel}`, newest)
        setPlayAllId(null)
        setPicked({ reel: e.reel, id: newest })
      }),
    []
  )

  // Space = play or pause, Home / End = start / end, ← / → = one frame (⇧ = one second), [ / ] = previous / next clip,
  // unless typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const t = e.target
      const typing = t instanceof Element && t.closest('input, textarea, select, [contenteditable]')
      // before the button check below: a clip just clicked in the rail keeps the focus
      if ((e.key === '[' || e.key === ']') && !typing && !e.metaKey && !e.ctrlKey) {
        const id = e.key === '[' ? prevId : nextId
        if (id) setSelectedId(id)
        return
      }
      if (
        t instanceof Element &&
        t.closest('input, textarea, select, button, [contenteditable], [role=slider]')
      )
        return
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault()
        seek(e.key === 'Home' ? 0 : duration)
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        seek(clock.get() + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / fps))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [clock, duration, seek, toggle, fps, prevId, nextId, setSelectedId])

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-full flex-col">
        <TitleBar
          reel={ws.workspace?.reel ?? null}
          reels={ws.reels}
          onOpenReel={ws.openReel}
          onNewReel={ws.newReel}
          onEmptyReel={() => ws.cleanup(true)}
          onDeleteReel={ws.deleteReel}
          fps={fps}
          onFps={setFps}
          clipCount={clipCount}
          onClipCount={setClipCount}
          canExport={!!playable && playable.kind === 'video'}
          exporting={exporter}
          onExport={() => {
            if (!playable) return
            setFreed(null)
            exporter.start(playable.id, fill)
          }}
          onStopExport={exporter.stop}
        />
        <ExportBar
          state={exporter}
          reel={ws.workspace?.reel ?? null}
          onDismiss={() => {
            exporter.dismiss()
            setFreed(null)
          }}
          freed={freed}
          onCleanup={() => ws.cleanup().then(setFreed)}
        />
        <div className="flex min-h-0 flex-1">
          <ResourceBin
            workspace={ws.workspace}
            selectedId={selected?.id ?? null}
            onSelect={setSelectedId}
            onImportPaths={ws.importPaths}
            onPick={ws.pick}
            copying={ws.copying}
            onRemove={ws.remove}
            onInfo={ws.setInfo}
            download={ws.download}
            onAddLink={ws.addLink}
            onCancelLink={ws.cancelLink}
            onJoin={joinToPrompt}
            onReference={ws.apply}
          />
          <Preview
            resource={selected}
            video={video}
            clock={clock}
            playing={playing}
            duration={duration}
            onSeek={seek}
            onToggle={toggle}
            autoPlay={playingAll}
            onEnded={onEnded}
            fill={fill}
            onFill={setFill}
          />
          {set.length > 1 && (
            <ClipRail
              clips={set}
              openId={selected?.id ?? null}
              onOpen={setSelectedId}
              playingAll={playingAll}
              onPlayAll={onPlayAll}
            />
          )}
          <div className="flex w-[340px] shrink-0 flex-col border-l bg-panel">
            {postKit.kit && (
              <PostKitPanel kit={postKit.kit} onTick={postKit.tick} onPosted={postKit.posted} />
            )}
            <ChatPanel
              workspace={ws.workspace}
              openPath={isReference ? null : (selected?.path ?? null)}
              onPrompt={ws.setPrompt}
              onDone={ws.reload}
              clipCount={clipCount}
            />
          </div>
        </div>
        <Timeline
          resource={playable}
          trackName={isReference ? 'Reference' : undefined}
          clock={clock}
          duration={duration}
          onSeek={seek}
          clips={cuts}
          onOpenClip={setSelectedId}
          captions={transcript.captions}
          canTranscribe={!clip && !!playable && !playable.transcript}
          transcribing={transcript.transcribing}
          onTranscribe={transcript.start}
          onStopTranscribe={transcript.stop}
          onUseRange={isReference ? undefined : rangeToPrompt}
          voiceovers={voiceovers}
          onMakeVoiceover={canVoice ? makeVoiceover : undefined}
          onMoveVoiceover={ws.moveVoiceover}
          onDeleteVoiceover={ws.deleteVoiceover}
        />
        <MusicRow
          music={music}
          songs={resources.filter((r) => r.kind === 'audio' && !r.missing)}
          state={musicState}
          onChange={ws.setMusic}
          onAdd={ws.pickSong}
        />
      </div>
    </TooltipProvider>
  )
}
