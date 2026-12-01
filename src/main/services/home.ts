import { app } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

/** ~/Movies/Clipfora: the reels, the speech model, and the agent's guide and skills. */
export const clipforaDir = (): string => join(app.getPath('videos'), 'Clipfora')

/** Homebrew's ffmpeg-full has the subtitle filters (libass, drawtext) the plain ffmpeg formula leaves out. */
const FULL = ['/opt/homebrew/opt/ffmpeg-full/bin/ffmpeg', '/usr/local/opt/ffmpeg-full/bin/ffmpeg']
export const ffmpegBin = (): string => FULL.find((p) => existsSync(p)) ?? 'ffmpeg'
