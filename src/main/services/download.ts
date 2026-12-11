import type { BrowserWindow } from 'electron'
import type { ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { type DownloadEvent, REFERENCE_LIMIT } from '../../shared/types'
import { googleDocId } from './gdoc'
import { downloadError, progressOf, videoLink } from './link'
import { loginShell, q, stopGroup } from './shell'
import { currentReel, reelDir } from './reels'
import { listReferences } from './clips'
import { getWorkspace, importFiles } from './workspace'

let child: ChildProcess | null = null

/**
 * Fetch a video from a link with yt-dlp, then import the file like a dropped one, or keep it as a reference video.
 * Up to 1080p, H.264 + AAC in an mp4, so the preview and ffmpeg both read it. One download at a time.
 */
export function downloadLink(win: BrowserWindow, link: unknown, into: unknown = 'media'): void {
  const send = (e: DownloadEvent): void => {
    if (!win.isDestroyed()) win.webContents.send('download:event', e)
  }
  const url = videoLink(link)
  if (!url)
    return send({
      type: 'error',
      text: 'That is not a web link. Paste one that starts with https://'
    })
  if (googleDocId(url))
    return send({
      type: 'error',
      text: 'That is a Google Doc, not a video. Import it in the Info tab as the campaign brief.'
    })
  if (child) return send({ type: 'error', text: 'Another download is still running.' })

  // the reel the download started in, even if another reel is open by the time it finishes
  const reel = currentReel()
  const reference = into === 'reference'
  // a reference download takes only what fits: a folder or playlist link stops once the reel is full
  const room = reference ? REFERENCE_LIMIT - listReferences(reel).length : Infinity
  if (room <= 0)
    return send({
      type: 'error',
      text: `A reel holds ${REFERENCE_LIMIT} reference videos. Remove one to add another.`
    })
  const dir = join(reelDir(reel), reference ? 'reference' : 'media')
  const partsDir = join(reelDir(reel), 'work', '.reference-download')
  mkdirSync(dir, { recursive: true })
  const args = [
    '--no-playlist',
    ...(reference ? ['--max-downloads', String(room)] : []),
    '--newline',
    '--progress',
    ...['-S', 'res:1080,vcodec:h264,acodec:m4a'],
    ...['--merge-output-format', 'mp4'],
    // a reference download writes its parts in a hidden folder and only moves the finished video in, so a stopped
    // one never leaves a half video that would count as a reference
    ...(reference
      ? ['-P', `home:${dir}`, '-P', `temp:${partsDir}`, '-o', '%(title).80B [%(id)s].%(ext)s']
      : ['-o', join(dir, '%(title).80B [%(id)s].%(ext)s')]),
    ...['--print', 'after_move:filepath'],
    '--',
    url
  ]
  const proc = loginShell(`yt-dlp ${args.map(q).join(' ')}`, { detached: true })
  child = proc
  send({ type: 'progress', percent: 0 })

  // every file the link brings: one for a video, all of them for a Google Drive folder or a playlist
  const files: string[] = []
  let out = ''
  let err = ''
  proc.stdout?.on('data', (b: Buffer) => {
    out += b.toString()
    const lines = out.split('\n')
    out = lines.pop() ?? ''
    for (const line of lines) {
      const percent = progressOf(line)
      if (percent !== null) send({ type: 'progress', percent })
      else if (isAbsolute(line.trim())) files.push(line.trim()) // --print after_move:filepath
    }
  })
  proc.stderr?.on('data', (b: Buffer) => {
    err += b.toString()
  })
  proc.on('error', (e) => {
    if (child === proc) child = null
    send({ type: 'error', text: e.message })
  })
  proc.on('exit', (code, signal) => {
    if (child === proc) child = null
    if (reference) rmSync(partsDir, { recursive: true, force: true })
    if (signal) return send({ type: 'cancelled' })
    if (code === 127)
      return send({
        type: 'error',
        text: 'yt-dlp is not installed. In Terminal: brew install yt-dlp'
      })
    // a folder where some files failed still brings the rest; an error only when nothing came
    const got = files.filter((f) => existsSync(f))
    if (got.length === 0)
      return send({ type: 'error', text: downloadError(url, err) || 'The download failed.' })
    if (reference) return send({ type: 'done', workspace: getWorkspace() })
    importFiles(got, reel)
      .then((workspace) => send({ type: 'done', workspace }))
      .catch((e: Error) => send({ type: 'error', text: e.message }))
  })
}

export const downloading = (): boolean => child !== null

export function stopDownload(): void {
  stopGroup(child)
}
