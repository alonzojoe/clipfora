import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ReelSummary } from '../../shared/types'
import { clipforaDir } from './home'
import { getReel, setClipCount, setReel } from './settings'

/** The folders every reel has. */
export const REEL_FOLDERS = [
  'media',
  'transcripts',
  'assets',
  'clips',
  'work',
  'output',
  'reference'
] as const

/** A reel name is a lowercase slug, so it is always one plain folder name. */
export const isReelName = (name: unknown): name is string =>
  typeof name === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(name)

/** new-reel, then new-reel-2, new-reel-3…: the first one not taken. */
export function nextReelName(taken: string[], base = 'new-reel'): string {
  const used = new Set(taken)
  if (!used.has(base)) return base
  let n = 2
  while (used.has(`${base}-${n}`)) n++
  return `${base}-${n}`
}

export const reelsDir = (): string => join(clipforaDir(), 'reels')

/** Where a reel keeps the transcript of one of its imported files, by the file's id. */
export const transcriptPath = (reel: string, id: string): string =>
  join(reelDir(reel), 'transcripts', `${id}.srt`)

/** The folder of a reel. Throws on anything that is not a reel name, so no name reaches outside reels/. */
export function reelDir(name: unknown): string {
  if (!isReelName(name)) throw new Error(`Not a reel name: ${String(name)}`)
  return join(reelsDir(), name)
}

const names = (): string[] =>
  existsSync(reelsDir())
    ? readdirSync(reelsDir(), { withFileTypes: true })
        .filter((d) => d.isDirectory() && isReelName(d.name))
        .map((d) => d.name)
    : []

const updatedAt = (name: string): number => {
  const f = join(reelDir(name), 'reel.json')
  return existsSync(f) ? statSync(f).mtimeMs : statSync(reelDir(name)).mtimeMs
}

const countMp4 = (dir: string): number =>
  existsSync(dir)
    ? readdirSync(dir).filter((f) => f.endsWith('.mp4') && !f.startsWith('.')).length
    : 0

/** Finished clips: the videos in each clips/<source>/ folder. */
const countClips = (dir: string): number =>
  existsSync(dir)
    ? readdirSync(dir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .reduce((n, d) => n + countMp4(join(dir, d.name)), 0)
    : 0

/** Every reel, the one changed last first. */
export function listReels(): ReelSummary[] {
  return names()
    .map((name) => ({
      name,
      clips: countClips(join(reelDir(name), 'clips')),
      exports: countMp4(join(reelDir(name), 'output')),
      updatedAt: updatedAt(name)
    }))
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

/** Make the next new-reel folder with its sub-folders and an empty reel.json, and open it with one clip to make. */
export function createReel(): string {
  const name = nextReelName(names())
  for (const sub of REEL_FOLDERS) mkdirSync(join(reelDir(name), sub), { recursive: true })
  writeFileSync(
    join(reelDir(name), 'reel.json'),
    `${JSON.stringify({ resources: [], info: '', prompt: '' }, null, 2)}\n`
  )
  setReel(name)
  setClipCount(1)
  return name
}

/** Open an existing reel. Returns false when there is no such reel. */
export function openReel(name: unknown): boolean {
  if (!isReelName(name) || !names().includes(name)) return false
  setReel(name)
  return true
}

/** Delete a reel's whole folder. The open reel then falls back to the newest left, or a new one. */
export function deleteReel(name: string): void {
  rmSync(reelDir(name), { recursive: true, force: true })
}

/** The open reel: the one saved in settings, else the newest, else a new one. */
export function currentReel(): string {
  const saved = getReel()
  if (saved && isReelName(saved) && existsSync(reelDir(saved))) return saved
  const newest = listReels()[0]?.name
  if (newest) {
    setReel(newest)
    return newest
  }
  return createReel()
}

/** A name the app gave, not the user: only these are renamed after their topic. */
export const isAutoName = (name: string): boolean => /^new-reel(-\d+)?$/.test(name)

/** A reel name from its topic: the brief's first line (its title), else the first imported file's name. */
export function topicName(info: string, files: string[]): string | null {
  const title = info
    .split('\n')
    .map((l) => l.replace(/[#*_`>[\]()]/g, ' ').trim())
    .find(Boolean)
  const file = files[0]
    ?.split('/')
    .pop()
    ?.replace(/\.[^.]+$/, '')
    .replace(/\[[^\]]*\]/g, '')
  for (const text of [title, file]) {
    const slug = (text ?? '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    // at most 48 characters, cut at a word
    const short = slug.length > 48 ? slug.slice(0, 48).replace(/-[^-]*$/, '') : slug
    if (short && !isAutoName(short)) return short
  }
  return null
}
