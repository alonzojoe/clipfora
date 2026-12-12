import type { ChildProcess } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { clipPath } from './clips'
import { command, probe, runCommand } from './ffmpeg'
import { ffmpegBin } from './home'
import { musicFilter, songInput } from './musicPlan'
import { currentReel, reelDir } from './reels'
import { stopGroup } from './shell'
import { getMusic, resourcePath } from './workspace'

/** The music rendered for the preview, kept in the reel's scratch folder so Clean up deletes it. */
const partsDir = (): string => join(reelDir(currentReel()), 'work', '.music')

/** The path behind clip://music/<key>: only music this app rendered for the open reel. */
export function musicPath(key: unknown): string | null {
  if (typeof key !== 'string' || !/^[a-f0-9]{40}$/.test(key)) return null
  const path = join(partsDir(), `${key}.m4a`)
  return existsSync(path) ? path : null
}

let child: ChildProcess | null = null

/**
 * The music layer alone for one clip or video, as a clip:// link the preview plays beside it: cut, looped, lowered
 * under the voice and faded like the export, but at full volume. Rendered once for each clip and setting. Asking for
 * another stops the one still rendering, which then answers null, as does a reel with no music layer.
 */
export async function previewMusic(id: unknown): Promise<string | null> {
  stopGroup(child)
  child = null
  const layer = getMusic()
  const clip = clipPath(id) ?? resourcePath(id)
  if (!layer || !clip || !existsSync(clip)) return null
  const { start, duck, fade } = layer.music
  const key = createHash('sha1')
    .update(
      JSON.stringify([
        clip,
        statSync(clip).mtimeMs,
        layer.song,
        statSync(layer.song).mtimeMs,
        start,
        duck,
        fade
      ])
    )
    .digest('hex')
  const url = `clip://music/${key}`
  if (musicPath(key)) return url

  const dir = partsDir()
  mkdirSync(dir, { recursive: true })
  const part = join(dir, `.${randomUUID()}.m4a`)
  let mine: ChildProcess | null = null
  const started = (p: ChildProcess): void => {
    mine = p
    child = p
  }
  const info = await probe(clip, started)
  if (child !== mine) return null // another clip was asked for meanwhile
  if (!info || !(info.duration > 0)) throw new Error('Could not read the clip.')
  const r = await runCommand(
    command(ffmpegBin(), [
      '-y',
      '-i',
      clip,
      ...songInput(layer.song, layer.music),
      '-filter_complex',
      musicFilter(layer.music, { seconds: info.duration, audio: info.audio }, false),
      '-map',
      '[out]',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      part
    ]),
    started
  )
  const stopped = child !== mine
  if (!stopped) child = null
  if (stopped || r.signal || r.code !== 0) {
    rmSync(part, { force: true })
    if (stopped || r.signal) return null
    throw new Error('Could not prepare the music.')
  }
  renameSync(part, join(dir, `${key}.m4a`))
  return url
}
