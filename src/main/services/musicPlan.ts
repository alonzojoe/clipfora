import type { Music } from '../../shared/types'

/** One sample format for the clip and the song, so they mix whatever they were recorded in. */
const FORMAT = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo'

/** The song as ffmpeg's second input: from its start point, and from its beginning again whenever it runs out. */
export const songInput = (song: string, music: Music): string[] => [
  '-ss',
  String(music.start),
  '-stream_loop',
  '-1',
  '-i',
  song
]

/**
 * The music layer as an ffmpeg filter graph that ends in [out], exactly `seconds` long. Input 0 is the clip, input 1
 * the song. `mix` is what Export encodes: the clip's own sound with the song at its volume. Without it, the song
 * alone for the preview, which sets the volume as it plays. Both come from here, so the preview sounds like the export.
 */
export function musicFilter(
  music: Music,
  clip: { seconds: number; audio: boolean },
  mix: boolean
): string {
  const duck = music.duck && clip.audio
  const trim = `atrim=0:${clip.seconds}`
  const graph: string[] = []
  if (clip.audio && (mix || duck)) {
    const outs = mix ? (duck ? ',asplit[voice][key]' : '[voice]') : '[key]'
    graph.push(`[0:a]${FORMAT},apad,${trim}${outs}`)
  }
  graph.push(`[1:a]${FORMAT},${trim}${mix ? `,volume=${music.volume}` : ''}[song]`)
  let last = 'song'
  if (duck) {
    graph.push('[song][key]sidechaincompress=threshold=0.03:ratio=4:attack=40:release=500[ducked]')
    last = 'ducked'
  }
  if (music.fade) {
    const fade = Math.min(2, clip.seconds / 4)
    graph.push(`[${last}]afade=t=out:st=${clip.seconds - fade}:d=${fade}[faded]`)
    last = 'faded'
  }
  graph.push(
    mix && clip.audio
      ? `[voice][${last}]amix=inputs=2:duration=first:normalize=0[out]`
      : `[${last}]anull[out]`
  )
  return graph.join(';')
}

/** A voiceover in a clip's sound: its audio file, and where in the clip it starts, in seconds. */
export type Line = { file: string; start: number }

/**
 * What one clip's sound gets on top of its own, as ffmpeg inputs after the clip and a filter graph ending in [out]:
 * the music layer and the voiceover lines. `mix` as in musicFilter. Null when there is nothing to add.
 */
export function soundMix(
  clip: { seconds: number; audio: boolean },
  layer: { song: string; music: Music } | null,
  _lines: Line[],
  mix: boolean
): { inputs: string[]; filter: string } | null {
  if (!layer) return null
  return { inputs: songInput(layer.song, layer.music), filter: musicFilter(layer.music, clip, mix) }
}
