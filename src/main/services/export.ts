import type { BrowserWindow } from 'electron'
import type { ChildProcess } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { ExportEvent } from '../../shared/types'
import { clipPath, listClips } from './clips'
import {
  encodeArgs,
  exportsFor,
  type Loudness,
  measureArgs,
  outputName,
  parseLoudness,
  progressPercent
} from './exportPlan'
import { ffmpegBin } from './home'
import { kindOf } from './media'
import { currentReel, reelDir } from './reels'
import { getClipCount, getFps } from './settings'
import { notifyExport } from './notify'
import { loginShell, q, stopGroup } from './shell'
import { resourcePath } from './workspace'

let child: ChildProcess | null = null
let stopped = false
/** an export run, across all its outputs: child is null between them */
let running = false

type Run = { code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }

/** Run one command in its own process group, so Stop ends it whole. `onOut` sees stdout as it arrives. */
function run(cmd: string, onOut?: (chunk: string) => void): Promise<Run> {
  return new Promise((resolve) => {
    const p = loginShell(cmd, { detached: true })
    child = p
    let stdout = ''
    let stderr = ''
    p.stdout?.on('data', (b: Buffer) => {
      const text = b.toString()
      stdout = (stdout + text).slice(-20_000)
      onOut?.(text)
    })
    p.stderr?.on('data', (b: Buffer) => {
      stderr = (stderr + b.toString()).slice(-20_000)
    })
    p.on('error', (e) => resolve({ code: 1, signal: null, stdout, stderr: e.message }))
    p.on('exit', (code, signal) => resolve({ code, signal, stdout, stderr }))
  })
}

const command = (bin: string, args: string[]): string => [bin, ...args].map(q).join(' ')

const lastLine = (text: string): string =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .at(-1) ?? ''

/** The file's length in seconds and whether it has sound. */
async function probe(path: string): Promise<{ duration: number; audio: boolean } | null> {
  const r = await run(
    command('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration:stream=codec_type',
      '-of',
      'json',
      path
    ])
  )
  try {
    const j = JSON.parse(r.stdout) as {
      format?: { duration?: string }
      streams?: { codec_type?: string }[]
    }
    return {
      duration: Number(j.format?.duration) || 0,
      audio: (j.streams ?? []).some((s) => s.codec_type === 'audio')
    }
  } catch {
    return null
  }
}

/**
 * Export the open item (an imported video or a finished clip, by id) into the reel's output folder at the chosen
 * frame rate: 1080 × 1920, filled or fitted like the preview, sound balanced to -14 LUFS. A long video with clips
 * cut from it exports its newest clips instead, as many as the Clips switch says, one after another. Each file is
 * written to a hidden part file and renamed when complete, so output/ never holds half a video. One export at a time.
 */
export async function exportItem(win: BrowserWindow, id: unknown, fill: unknown): Promise<void> {
  const reel = currentReel()
  let started = false
  const send = (e: ExportEvent): void => {
    if (!win.isDestroyed()) win.webContents.send('export:event', e)
    // a notification once a real export ends; a refusal before it starts is already on screen
    if (e.type === 'progress') started = true
    if (e.type === 'done')
      notifyExport(win, e.reel, { path: join(reelDir(e.reel), 'output', e.name), count: e.count })
    if (e.type === 'error' && started) notifyExport(win, reel, { error: e.text })
  }
  if (running) return send({ type: 'error', text: 'Another export is still running.' })
  const path = resourcePath(id, reel) ?? clipPath(id)
  if (!path || kindOf(path) !== 'video' || !existsSync(path)) {
    return send({ type: 'error', text: 'Open a video or a clip to export.' })
  }
  const paths = exportsFor(path, listClips(reel), getClipCount())
  running = true
  stopped = false
  try {
    const names: string[] = []
    let size = 0
    for (const [i, p] of paths.entries()) {
      const out = await render(send, reel, p, fill, i + 1, paths.length)
      if (!out) return // stopped or failed: render said so, and the outputs before it stay
      names.push(out.name)
      size += out.size
    }
    send({ type: 'done', reel, name: names[0], size, count: names.length })
  } catch (e) {
    // a failed rename or a full disk must not leave the app thinking an export is still running
    send({ type: 'error', text: e instanceof Error ? e.message : String(e) })
  } finally {
    child = null
    running = false
  }
}

/** One output: the finished file's name and size, or null after sending why it stopped. */
async function render(
  send: (e: ExportEvent) => void,
  reel: string,
  path: string,
  fill: unknown,
  item: number,
  items: number
): Promise<{ name: string; size: number } | null> {
  const fps = getFps()
  const dir = join(reelDir(reel), 'output')
  mkdirSync(dir, { recursive: true })
  const name = outputName(basename(path))
  const part = join(dir, `.${name}`)
  const fail = (e: ExportEvent): null => {
    child = null
    rmSync(part, { force: true })
    send(e)
    return null
  }

  send({ type: 'progress', stage: 'loudness', percent: 0, item, items })
  const info = await probe(path)
  if (stopped) return fail({ type: 'cancelled' })
  if (!info) return fail({ type: 'error', text: `Could not read ${basename(path)}.` })
  let loudness: Loudness | null = null
  if (info.audio) {
    const m = await run(command(ffmpegBin(), measureArgs(path)))
    if (stopped || m.signal) return fail({ type: 'cancelled' })
    loudness = parseLoudness(m.stderr)
  }

  send({ type: 'progress', stage: 'encode', percent: 0, item, items })
  let lines = ''
  const r = await run(
    command(
      ffmpegBin(),
      encodeArgs({
        input: path,
        output: part,
        fill: fill !== false,
        fps,
        audio: info.audio,
        loudness
      })
    ),
    (text) => {
      lines = (lines + text).slice(-2_000)
      const percent = progressPercent(lines, info.duration)
      if (percent !== null) send({ type: 'progress', stage: 'encode', percent, item, items })
    }
  )
  if (stopped || r.signal) return fail({ type: 'cancelled' })
  if (r.code !== 0 || !existsSync(part))
    return fail({ type: 'error', text: lastLine(r.stderr) || 'The export failed.' })
  renameSync(part, join(dir, name))
  // the clip's post kit (caption, tags, checks) goes with it, since Clean up deletes the preview it sat next to
  const kit = path.replace(/\.[^./]+$/, '.post.txt')
  if (existsSync(kit)) copyFileSync(kit, join(dir, name.replace(/\.mp4$/, '.post.txt')))
  child = null
  return { name, size: statSync(join(dir, name)).size }
}

export const exporting = (): boolean => running

export function stopExport(): void {
  stopped = true
  stopGroup(child)
}
