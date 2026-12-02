import type { BrowserWindow } from 'electron'
import type { ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { type Caption, parseSrt } from '../../shared/srt'
import type { TranscribeEvent } from '../../shared/types'
import { clipforaDir, ffmpegBin } from './home'
import { currentReel, reelDir, transcriptPath } from './reels'
import { loginShell, q, stopGroup } from './shell'
import { getWorkspace, resourcePath } from './workspace'

let child: ChildProcess | null = null

const modelPath = (): string => join(clipforaDir(), 'models', 'ggml-base.en.bin')

/**
 * Transcribe an imported file with whisper.cpp into the reel's transcripts/<id>.srt: ffmpeg makes the
 * 16 kHz mono WAV whisper needs, then whisper-cli writes the SRT. English only (the base.en model). One at a time.
 */
export function transcribe(win: BrowserWindow, id: unknown): void {
  const send = (e: TranscribeEvent): void => {
    if (!win.isDestroyed()) win.webContents.send('transcribe:event', e)
  }
  const key = typeof id === 'string' ? id : ''
  // the reel the transcription started in, even if another reel is open by the time it finishes
  const reel = currentReel()
  const path = resourcePath(key, reel)
  if (!path) return send({ id: key, type: 'error', text: 'That file is not imported.' })
  if (child)
    return send({ id: key, type: 'error', text: 'Another file is still being transcribed.' })
  if (!existsSync(modelPath())) {
    return send({
      id: key,
      type: 'error',
      text: 'The speech model is missing. Download ggml-base.en.bin into Movies/Clipfora/models, as the README explains.'
    })
  }

  const out = transcriptPath(reel, key)
  const part = out.replace(/\.srt$/, '.part') // whisper adds .srt, so the half-written file never looks finished
  const wav = join(reelDir(reel), 'work', `${key}.wav`)
  mkdirSync(dirname(out), { recursive: true })
  mkdirSync(dirname(wav), { recursive: true })
  const cmd = [
    `${q(ffmpegBin())} -v error -y -i ${q(path)} -vn -ar 16000 -ac 1 -c:a pcm_s16le ${q(wav)}`,
    `whisper-cli -m ${q(modelPath())} -f ${q(wav)} -l en -np -pp -osrt -of ${q(part)}`
  ].join(' && ')
  const proc = loginShell(cmd, { detached: true })
  child = proc
  send({ id: key, type: 'progress', percent: 0 })

  let err = ''
  proc.stderr?.on('data', (b: Buffer) => {
    const text = b.toString()
    // -pp prints "whisper_print_progress_callback: progress =  45%"
    const m = /progress\s*=\s*(\d+)%/.exec(
      text.split('\n').findLast((l) => l.includes('progress =')) ?? ''
    )
    if (m) send({ id: key, type: 'progress', percent: Math.min(100, Number(m[1])) })
    err = (err + text).slice(-4000)
  })
  proc.on('error', (e) => {
    if (child === proc) child = null
    send({ id: key, type: 'error', text: e.message })
  })
  proc.on('exit', (code, signal) => {
    if (child === proc) child = null
    rmSync(wav, { force: true })
    const done = `${part}.srt`
    if (signal) {
      rmSync(done, { force: true })
      return send({ id: key, type: 'cancelled' })
    }
    if (code === 127) {
      return send({
        id: key,
        type: 'error',
        text: 'whisper.cpp is not installed. In Terminal: brew install whisper.cpp'
      })
    }
    if (code !== 0 || !existsSync(done)) {
      const reason = err
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.includes('progress ='))
        .at(-1)
      return send({ id: key, type: 'error', text: reason || 'Transcription failed.' })
    }
    renameSync(done, out)
    send({ id: key, type: 'done', workspace: getWorkspace() })
  })
}

/** The captions of an imported file, empty until it is transcribed. */
export function getTranscript(id: unknown): Caption[] {
  const reel = currentReel()
  if (typeof id !== 'string' || !resourcePath(id, reel)) return []
  const path = transcriptPath(reel, id)
  return existsSync(path) ? parseSrt(readFileSync(path, 'utf8')) : []
}

export const transcribing = (): boolean => child !== null

export function stopTranscribe(): void {
  stopGroup(child)
}
