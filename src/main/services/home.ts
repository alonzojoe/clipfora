import { app } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

/** ~/Movies/Clipfora: downloads, the speech model, the agent's work files and the finished clips. */
export const clipforaDir = (): string => join(app.getPath('videos'), 'Clipfora')

/** Where the app keeps the transcript of an imported file, by its id. */
export const transcriptPath = (id: string): string =>
  join(clipforaDir(), 'transcripts', `${id}.srt`)

/** Homebrew's ffmpeg-full has the subtitle filters (libass, drawtext) the plain ffmpeg formula leaves out. */
const FULL = ['/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg', '/usr/local/opt/ffmpeg-full/bin/ffmpeg']
export const ffmpegBin = (): string => FULL.find((p) => existsSync(p)) ?? 'ffmpeg'
