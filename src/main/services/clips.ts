import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join, relative, sep } from 'node:path'
import type { Clip } from '../../shared/types'
import { kindOf } from './media'
import { currentReel, reelDir } from './reels'

/** The open reel's clips folder: the app only ever shows and serves the open reel's clips. */
const clipsDir = (reel = currentReel()): string => join(reelDir(reel), 'clips')

const idOf = (path: string): string => Buffer.from(path).toString('base64url')

/** One entry of a clips.json the agent wrote. Checked field by field: the file is not ours. */
type Entry = { file?: unknown; start?: unknown; end?: unknown; title?: unknown }

/**
 * A manifest entry → a clip, or null when it is not usable. `file` must be a plain file name of a video that
 * exists in the manifest's own folder, so a manifest can never point the app at a file somewhere else.
 */
export function toClip(dir: string, source: unknown, entry: Entry): Clip | null {
  const { file, start, end, title } = entry
  if (typeof file !== 'string' || file !== basename(file) || kindOf(file) !== 'video') return null
  if (typeof start !== 'number' || typeof end !== 'number' || !(end > start) || start < 0)
    return null
  const path = join(dir, file)
  if (!existsSync(path) || !statSync(path).isFile()) return null
  return {
    id: idOf(path),
    path,
    name: file,
    title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 200) : file,
    source: typeof source === 'string' ? source : '',
    start,
    end,
    size: statSync(path).size,
    // the file's time in the link: a remade clip keeps its name, and the preview only reloads when the link changes
    url: `clip://clip/${idOf(path)}?v=${Math.round(statSync(path).mtimeMs)}`
  }
}

/** Every finished clip of the open reel: each folder in its clips/ holds one source's clips and their clips.json. */
export function listClips(reel = currentReel()): Clip[] {
  const root = clipsDir(reel)
  if (!existsSync(root)) return []
  return readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.'))
    .flatMap((d) => {
      const dir = join(root, d.name)
      try {
        const m = JSON.parse(readFileSync(join(dir, 'clips.json'), 'utf8')) as {
          source?: unknown
          clips?: unknown
        }
        const entries = Array.isArray(m.clips) ? (m.clips as Entry[]) : []
        const listed = entries.map((e) => toClip(dir, m.source, e ?? {})).filter((c) => c !== null)
        return [...listed, ...unlisted(dir, listed)]
      } catch {
        return unlisted(dir, []) // no manifest yet, or one still being written
      }
    })
}

/**
 * Clip videos the manifest leaves out (a stopped run, a manifest the agent rewrote): still shown, so no preview the
 * agent made is lost. Their place in the source is unknown, so they stay off the timeline.
 */
function unlisted(dir: string, listed: Clip[]): Clip[] {
  const known = new Set(listed.map((c) => c.name))
  return readdirSync(dir)
    .filter((f) => !f.startsWith('.') && kindOf(f) === 'video' && !known.has(f))
    .sort()
    .flatMap((f) => {
      const clip = toClip(dir, '', { file: f, start: 0, end: 1 })
      return clip ? [{ ...clip, end: 0 }] : []
    })
}

/** The path behind a clip:// id when it is a video inside `dir`, else null: the window can read nothing else. */
function videoInside(dir: string, id: unknown): string | null {
  if (typeof id !== 'string') return null
  const path = Buffer.from(id, 'base64url').toString()
  const rel = relative(dir, path)
  if (!rel || rel.startsWith('..') || rel.split(sep).some((p) => p.startsWith('.'))) return null
  return kindOf(path) === 'video' && existsSync(path) ? path : null
}

/** The path behind clip://clip/<id>: only video files inside the clips folder. */
export const clipPath = (id: unknown): string | null => videoInside(clipsDir(), id)

const outputDir = (reel = currentReel()): string => join(reelDir(reel), 'output')
const referenceDir = (reel = currentReel()): string => join(reelDir(reel), 'reference')

/** The path behind clip://output/<id>: only exported videos of the open reel. */
export const exportPath = (id: unknown): string | null => videoInside(outputDir(), id)

/** The path behind clip://reference/<id>: only reference videos of the open reel. */
export const referencePath = (id: unknown): string | null => videoInside(referenceDir(), id)

/** The videos in one of a reel's folders, shaped like clips and served from clip://<host>/ so they open in the preview. */
function videosIn(dir: string, host: string): Clip[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => !f.startsWith('.') && kindOf(f) === 'video')
    .flatMap((f) => {
      const c = toClip(dir, '', { file: f, start: 0, end: 1 })
      return c ? [{ ...c, end: 0, url: c.url.replace('clip://clip/', `clip://${host}/`) }] : []
    })
}

/** The open reel's exports, newest first: they open in the preview like clips, so several exported at once can be watched in turn. */
export const listExports = (reel = currentReel()): Clip[] =>
  videosIn(outputDir(reel), 'output').sort(
    (a, b) => statSync(b.path).mtimeMs - statSync(a.path).mtimeMs
  )

/** The reel's reference videos, by name: editing styles for the agent to copy. */
export const listReferences = (reel = currentReel()): Clip[] =>
  videosIn(referenceDir(reel), 'reference').sort((a, b) => a.name.localeCompare(b.name))
