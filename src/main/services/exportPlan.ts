import { extname } from 'node:path'
import type { Fps } from '../../shared/types'

/** What loudnorm's first pass measured, as the strings ffmpeg printed. */
export type Loudness = { i: string; tp: string; lra: string; thresh: string; offset: string }

/** The target every export is balanced to, as vfx's render.sh does: -14 LUFS, true peak -1.5 dBTP. */
const TARGET = 'I=-14:TP=-1.5:LRA=11'

/** 1080 × 1920 at `fps`: fill crops the centre, fit keeps the whole picture inside black bars. */
export const videoFilter = (fill: boolean, fps: Fps): string =>
  `${
    fill
      ? 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920'
      : 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=black'
  },fps=${fps},setsar=1`

/** Sound to mix in, the music layer and voiceovers: their input arguments, and the filter graph ending in [out]. */
export type Mix = { inputs: string[]; filter: string }

/** The first pass: measure the loudness of what will be heard. ffmpeg prints a JSON block on stderr. */
export const measureArgs = (input: string, mix?: Mix): string[] => [
  '-hide_banner',
  '-nostats',
  '-i',
  input,
  ...(mix
    ? [
        ...mix.inputs,
        '-filter_complex',
        `${mix.filter};[out]loudnorm=${TARGET}:print_format=json[a]`,
        '-map',
        '[a]'
      ]
    : ['-vn', '-af', `loudnorm=${TARGET}:print_format=json`]),
  '-f',
  'null',
  '-'
]

/** The measurement from the first pass, or null when there is none or the track is silent (-inf). */
export function parseLoudness(stderr: string): Loudness | null {
  const block = /\{[^{}]*"input_i"[^{}]*\}/.exec(stderr)?.[0]
  if (!block) return null
  try {
    const j = JSON.parse(block) as Record<string, string>
    const m = {
      i: j.input_i,
      tp: j.input_tp,
      lra: j.input_lra,
      thresh: j.input_thresh,
      offset: j.target_offset
    }
    return Object.values(m).every((v) => typeof v === 'string' && Number.isFinite(Number(v)))
      ? m
      : null
  } catch {
    return null
  }
}

type Encode = {
  input: string
  output: string
  fill: boolean
  fps: Fps
  audio: boolean
  loudness: Loudness | null
  mix?: Mix
}

/** The second pass: the finished 9:16 file, H.264 CRF 20, stripped of metadata, with progress lines on stdout. */
export function encodeArgs(encode: Encode): string[] {
  const { input, output, fill, fps, audio, loudness, mix } = encode
  const balance = loudness
    ? `loudnorm=${TARGET}:measured_I=${loudness.i}:measured_TP=${loudness.tp}:measured_LRA=${loudness.lra}:measured_thresh=${loudness.thresh}:offset=${loudness.offset}:linear=true`
    : null
  const sound = !audio
    ? ['-an']
    : [
        ...(mix
          ? [
              '-filter_complex',
              `${mix.filter};[out]${balance ?? 'anull'}[a]`,
              '-map',
              '0:v:0',
              '-map',
              '[a]'
            ]
          : balance
            ? ['-af', balance]
            : []),
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        '-ar',
        '48000'
      ]
  return [
    '-y',
    '-i',
    input,
    ...(mix?.inputs ?? []),
    '-vf',
    videoFilter(fill, fps),
    '-c:v',
    'libx264',
    '-crf',
    '20',
    '-preset',
    'veryfast',
    '-pix_fmt',
    'yuv420p',
    ...sound,
    // nothing hidden rides along: no source tags, chapters, subtitle or data tracks, no encoder names in the
    // container or the audio, and no x264 settings note (SEI units) in the video
    '-map_metadata',
    '-1',
    '-map_chapters',
    '-1',
    '-sn',
    '-dn',
    '-fflags',
    '+bitexact',
    '-flags:a',
    '+bitexact',
    '-bsf:v',
    'filter_units=remove_types=6',
    '-metadata:s:v',
    'encoder=',
    '-metadata:s:a',
    'encoder=',
    '-movflags',
    '+faststart',
    '-progress',
    'pipe:1',
    '-nostats',
    output
  ]
}

/** How far the encode is, 0 to 100, from ffmpeg's `-progress` lines; null when the lines carry no time. */
export function progressPercent(lines: string, duration: number): number | null {
  if (!(duration > 0)) return null
  const us = lines
    .split('\n')
    .findLast((l) => l.startsWith('out_time_us='))
    ?.slice('out_time_us='.length)
  const n = Number(us)
  if (us === undefined || !Number.isFinite(n)) return null
  return Math.min(100, (n / 1e6 / duration) * 100)
}

/** <source name in kebab case>-final-edit.mp4, without a download's [id]: exporting the same file again replaces it. */
export const outputName = (source: string): string => {
  const kebab = source
    .slice(0, source.length - extname(source).length)
    .replace(/\[[^\]]*\]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${kebab || 'clip'}-final-edit.mp4`
}

/**
 * The files one Export renders: an open clip alone; for an open long video, its newest `count` clips in list order,
 * or the video itself before any are cut from it.
 */
export function exportsFor(
  path: string,
  clips: { path: string; source: string }[],
  count: number
): string[] {
  if (clips.some((c) => c.path === path)) return [path]
  const cut = clips.filter((c) => c.source === path).map((c) => c.path)
  return cut.length > 0 ? cut.slice(-count) : [path]
}
