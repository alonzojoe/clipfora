import { randomUUID } from 'node:crypto'
import {
  constants,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statfsSync,
  statSync
} from 'node:fs'
import { copyFile } from 'node:fs/promises'
import { basename, dirname, join, relative, sep } from 'node:path'
import {
  type Music,
  REFERENCE_LIMIT,
  type Resource,
  type Voiceover,
  type Workspace
} from '../../shared/types'
import { listClips, listExports, listReferences, referencePath } from './clips'
import { freeName, importable, kindOf } from './media'
import { toMp4 } from './optimize'
import {
  currentReel,
  isAutoName,
  listReels,
  nextReelName,
  reelDir,
  topicName,
  transcriptPath
} from './reels'
import type { Line } from './musicPlan'
import { saveJson } from './save'
import { getReel, setReel } from './settings'

/** What a reel's reel.json holds: the path of each imported file, the brief and the prompt draft. Size and "missing" are read fresh every time. */
/** `notes` are the reference notes, by reference video file name. */
type Stored = {
  resources: StoredFile[]
  info: string
  prompt: string
  notes: Record<string, string>
  music: Music | null
  /** by the clip's path inside the reel folder, so a reel renamed after its topic keeps them */
  voiceovers: Record<string, StoredLine[]>
}
/** A voiceover as reel.json keeps it, with the voice that spoke it: its audio is assets/voiceover/<id>.mp3. */
type StoredLine = { id: string; text: string; start: number; voice?: string }
/** `from` is where the user's file was before it was copied in, so importing it again is skipped. */
type StoredFile = { id: string; path: string; from?: string }

const MAX_TEXT = 100_000
const MAX_NOTE = 300

/** A reel's reel.json. */
const file = (reel: string): string => join(reelDir(reel), 'reel.json')

/** A music layer from reel.json or the window, with its numbers in range, or null when it is not one. */
function toMusic(value: unknown): Music | null {
  const m = (value ?? {}) as Partial<Music>
  if (typeof m.id !== 'string' || !Number.isFinite(m.volume) || !Number.isFinite(m.start))
    return null
  return {
    id: m.id,
    volume: Math.min(1, Math.max(0, Number(m.volume))),
    start: Math.max(0, Number(m.start)),
    duck: m.duck === true,
    fade: m.fade === true
  }
}

function read(reel: string): Stored {
  try {
    const s = JSON.parse(readFileSync(file(reel), 'utf8')) as Partial<Stored>
    return {
      resources: Array.isArray(s.resources)
        ? s.resources.filter((r) => typeof r?.id === 'string' && typeof r?.path === 'string')
        : [],
      info: typeof s.info === 'string' ? s.info : '',
      prompt: typeof s.prompt === 'string' ? s.prompt : '',
      notes: Object.fromEntries(
        Object.entries(s.notes ?? {}).filter((e): e is [string, string] => typeof e[1] === 'string')
      ),
      music: toMusic(s.music),
      voiceovers: Object.fromEntries(
        Object.entries(s.voiceovers ?? {}).map(([place, lines]) => [
          place,
          (Array.isArray(lines) ? lines : []).filter(
            (l) =>
              typeof l?.id === 'string' && typeof l.text === 'string' && Number.isFinite(l.start)
          )
        ])
      )
    }
  } catch {
    return { resources: [], info: '', prompt: '', notes: {}, music: null, voiceovers: {} }
  }
}

function write(reel: string, s: Stored): void {
  saveJson(file(reel), s)
}

const isFile = (path: string): boolean => {
  try {
    return statSync(path).isFile()
  } catch {
    return false
  }
}

function toResource(reel: string, { id, path }: StoredFile): Resource | null {
  const kind = kindOf(path)
  if (!kind) return null
  const missing = !isFile(path)
  return {
    id,
    path,
    name: basename(path),
    kind,
    size: missing ? 0 : statSync(path).size,
    url: `clip://media/${id}`,
    missing,
    transcript: isFile(transcriptPath(reel, id)) ? transcriptPath(reel, id) : null
  }
}

export function getWorkspace(): Workspace {
  const reel = currentReel()
  const s = read(reel)
  const resources = s.resources.map((r) => toResource(reel, r)).filter((r) => r !== null)
  return {
    reel,
    resources,
    clips: listClips(),
    exports: listExports(reel),
    // reels from before the reference folder existed get it here
    reference:
      (mkdirSync(join(reelDir(reel), 'reference'), { recursive: true }),
      listReferences(reel).map((r) => ({ ...r, note: s.notes[r.name] ?? '' }))),
    music: getMusic(reel)?.music ?? null,
    voiceovers: voiceoversOf(reel, s),
    info: s.info,
    prompt: s.prompt
  }
}

// one import at a time: two overlapping drops would otherwise both copy the same file
let queue: Promise<unknown> = Promise.resolve()
let pending = 0

export function importFiles(paths: unknown, reel = currentReel()): Promise<Workspace> {
  pending++
  const job = queue.then(() => copyIn(paths, reel)).finally(() => pending--)
  queue = job.catch(() => {})
  return job
}

export const importing = (): boolean => pending > 0

/** Space a copy must leave free on the disk. */
const SPARE = 1024 ** 3
const gb = (bytes: number): string => `${(bytes / 1024 ** 3).toFixed(1)} GB`

/**
 * Copy files the user dropped or picked into the reel's media folder under a free name, and remember them. A file
 * already in that folder (a finished link download) is remembered where it is, and a file imported before is
 * skipped. Copies that would not fit on the disk with 1 GB to spare are refused before anything is copied.
 */
/** Refuse, before anything is copied, copies that would leave less than 1 GB free on the disk of `dir`. */
function ensureRoom(paths: string[], dir: string): void {
  const need = paths.reduce((n, p) => n + statSync(p).size, 0)
  const { bavail, bsize } = statfsSync(dir)
  if (need > bavail * bsize - SPARE) {
    throw new Error(
      `Not enough free space: the copy needs ${gb(need)}, and ${gb(bavail * bsize)} is free.`
    )
  }
}

async function copyIn(paths: unknown, reel: string): Promise<Workspace> {
  const media = join(reelDir(reel), 'media')
  mkdirSync(media, { recursive: true })
  const known = new Set(read(reel).resources.flatMap((r) => (r.from ? [r.path, r.from] : [r.path])))
  const list = (Array.isArray(paths) ? paths : []).filter(
    (p): p is string => typeof p === 'string' && !known.has(p) && importable(p) && isFile(p)
  )
  const files = [...new Set(list)]
  ensureRoom(
    files.filter((p) => dirname(p) !== media),
    media
  )
  const added: StoredFile[] = []
  try {
    for (const p of files) {
      if (dirname(p) === media) {
        added.push({ id: randomUUID(), path: kindOf(p) === 'video' ? await toMp4(p) : p })
        continue
      }
      let target: string
      for (;;) {
        target = join(media, freeName(basename(p), readdirSync(media)))
        try {
          await copyFile(p, target, constants.COPYFILE_EXCL)
          break
        } catch (e) {
          // another file took the name meanwhile: that file is not ours to delete, so pick a new name
          if ((e as NodeJS.ErrnoException).code === 'EEXIST') continue
          rmSync(target, { force: true }) // never leave half a copy behind
          throw e
        }
      }
      // every video in a reel is an optimized mp4, so the preview, the agent and Export all read the same thing
      added.push({
        id: randomUUID(),
        path: kindOf(target) === 'video' ? await toMp4(target) : target,
        from: p
      })
    }
  } finally {
    // what was copied stays listed even when a later file fails
    // read again: the brief or prompt may have changed while a large file was copying
    const now = read(reel)
    write(reel, { ...now, resources: [...now.resources, ...added] })
  }
  return getWorkspace()
}

/**
 * Remove a file from the reel: its copy in the reel's media folder and its transcript are deleted. A file outside
 * that folder is only forgotten. The caller asks the user first.
 */
export function removeResource(id: unknown): Workspace {
  const reel = currentReel()
  const s = read(reel)
  const gone = s.resources.find((r) => r.id === id)
  if (gone) {
    if (dirname(gone.path) === join(reelDir(reel), 'media')) rmSync(gone.path, { force: true })
    rmSync(transcriptPath(reel, gone.id), { force: true })
  }
  write(reel, { ...s, resources: s.resources.filter((r) => r.id !== id) })
  return getWorkspace()
}

export function setText(key: 'info' | 'prompt', text: unknown): void {
  const reel = currentReel()
  if (typeof text === 'string') write(reel, { ...read(reel), [key]: text.slice(0, MAX_TEXT) })
}

/** Where a voiceover's audio is kept in a reel. */
export const voiceoverFile = (reel: string, id: string): string =>
  join(reelDir(reel), 'assets', 'voiceover', `${id}.mp3`)

/** Each clip's voiceovers whose audio is still there, by the clip's full path, in the order they start. */
function voiceoversOf(reel: string, s: Stored): Record<string, Voiceover[]> {
  const out: Record<string, Voiceover[]> = {}
  for (const [place, lines] of Object.entries(s.voiceovers)) {
    const kept = lines
      .filter((l) => isFile(voiceoverFile(reel, l.id)))
      .sort((a, b) => a.start - b.start)
      .map((l) => ({ id: l.id, text: l.text, start: l.start, url: `clip://voiceover/${l.id}` }))
    if (kept.length > 0) out[join(reelDir(reel), place)] = kept
  }
  return out
}

/** The audio behind clip://voiceover/<id>: only a voiceover of the open reel. */
export function voiceoverPath(id: unknown): string | null {
  const reel = currentReel()
  const known = Object.values(read(reel).voiceovers).some((lines) => lines.some((l) => l.id === id))
  return known && typeof id === 'string' && isFile(voiceoverFile(reel, id))
    ? voiceoverFile(reel, id)
    : null
}

/**
 * Change the voiceover `id` of the open reel: `change` gives its new form, or null to take it out. Throws when the
 * reel has no such voiceover.
 */
export function changeVoiceover(id: unknown, change: (l: StoredLine) => StoredLine | null): void {
  const reel = currentReel()
  const s = read(reel)
  const place = Object.keys(s.voiceovers).find((p) => s.voiceovers[p].some((l) => l.id === id))
  if (!place) throw new Error('That voiceover is gone')
  const lines = s.voiceovers[place].flatMap((l) => (l.id === id ? (change(l) ?? []) : [l]))
  const voiceovers = { ...s.voiceovers, [place]: lines }
  if (lines.length === 0) delete voiceovers[place]
  write(reel, { ...s, voiceovers })
}

/** The voiceovers of the clip at `path`, as Export mixes them: each one's audio file and start. */
export function voiceoverLines(path: string, reel = currentReel()): Line[] {
  return (voiceoversOf(reel, read(reel))[path] ?? []).map((l) => ({
    file: voiceoverFile(reel, l.id),
    start: l.start
  }))
}

/** Save a voiceover of the clip at `path` in the open reel. */
export function addVoiceover(path: string, line: StoredLine): void {
  const reel = currentReel()
  const s = read(reel)
  const place = relative(reelDir(reel), path)
  write(reel, {
    ...s,
    voiceovers: { ...s.voiceovers, [place]: [...(s.voiceovers[place] ?? []), line] }
  })
}

/** The id of the imported file that came from `path` on the user's disk, or is at it, or null. */
export const importedId = (path: string): string | null =>
  read(currentReel()).resources.find((r) => r.from === path || r.path === path)?.id ?? null

/** The reel's music layer and the path of its song, or null without one or once the song is gone from the reel. */
export function getMusic(reel = currentReel()): { music: Music; song: string } | null {
  const { music, resources } = read(reel)
  const song = resources.find((r) => r.id === music?.id)?.path
  return music && song && kindOf(song) === 'audio' && isFile(song) ? { music, song } : null
}

/** Save the reel's music layer, or null for none. */
export function setMusic(music: unknown): void {
  const reel = currentReel()
  write(reel, { ...read(reel), music: toMusic(music) })
}

/** The path behind clip://media/<id>: only files the user imported can be read by the window. */
export function resourcePath(id: unknown, reel = currentReel()): string | null {
  return read(reel).resources.find((r) => r.id === id)?.path ?? null
}

/** After a cleanup: forget the reel's files that lived in its media folder, which is now empty. */
export function forgetMedia(reel = currentReel()): void {
  const s = read(reel)
  const media = join(reelDir(reel), 'media')
  const kept = Object.entries(s.voiceovers)
    .map(
      ([place, lines]) => [place, lines.filter((l) => isFile(voiceoverFile(reel, l.id)))] as const
    )
    .filter(([, lines]) => lines.length > 0)
  write(reel, {
    ...s,
    resources: s.resources.filter((r) => dirname(r.path) !== media),
    voiceovers: Object.fromEntries(kept)
  })
}

/**
 * An auto-named reel (new-reel, new-reel-2…) takes its topic's name once a clipping run made clips for it, so the
 * reels folder reads by campaign. Paths saved inside it are moved too. Returns the reel's name, new or unchanged.
 */
export function nameAfterTopic(reel: string): string {
  if (!isAutoName(reel)) return reel
  const s = read(reel)
  const base = topicName(
    s.info,
    s.resources.map((r) => r.path)
  )
  if (!base) return reel
  const name = nextReelName(
    listReels().map((r) => r.name),
    base
  )
  const from = reelDir(reel)
  const to = reelDir(name)
  try {
    renameSync(from, to)
  } catch {
    return reel // a file in use: keep the old name, the next run tries again
  }
  const moved = (p: string): string => (p.startsWith(from + sep) ? to + p.slice(from.length) : p)
  write(name, { ...s, resources: s.resources.map((r) => ({ ...r, path: moved(r.path) })) })
  const clips = join(to, 'clips')
  for (const d of existsSync(clips) ? readdirSync(clips) : []) {
    const manifest = join(clips, d, 'clips.json')
    try {
      const m = JSON.parse(readFileSync(manifest, 'utf8')) as { source?: unknown }
      if (typeof m.source === 'string') saveJson(manifest, { ...m, source: moved(m.source) })
    } catch {
      // no manifest in this folder
    }
  }
  if (getReel() === reel) setReel(name)
  return name
}

/** Delete a reference video from the open reel. */
export function removeReference(id: unknown): Workspace {
  const path = referencePath(id)
  if (path) {
    rmSync(path, { force: true })
    const reel = currentReel()
    const s = read(reel)
    const notes = { ...s.notes }
    delete notes[basename(path)]
    write(reel, { ...s, notes })
  }
  return getWorkspace()
}

/** Save what to copy from a reference video, such as "captions only"; an empty note is dropped. */
export function setReferenceNote(id: unknown, note: unknown): void {
  const path = referencePath(id)
  if (!path || typeof note !== 'string') return
  const reel = currentReel()
  const s = read(reel)
  const notes = { ...s.notes }
  const text = note.slice(0, MAX_NOTE)
  if (text.trim()) notes[basename(path)] = text
  else delete notes[basename(path)]
  write(reel, { ...s, notes })
}

// one add at a time: two overlapping drops would otherwise both see the same free room under the limit
let referenceJobs: Promise<unknown> = Promise.resolve()

/**
 * Copy videos into the open reel's reference folder, up to REFERENCE_LIMIT in all. Other files are skipped and a
 * clashing name gets a number. Returns the names refused because the reel was full.
 */
export function addReferences(
  paths: unknown
): Promise<{ workspace: Workspace; refused: string[] }> {
  const job = referenceJobs.then(() => copyReferences(paths))
  referenceJobs = job.catch(() => undefined)
  return job
}

async function copyReferences(
  paths: unknown
): Promise<{ workspace: Workspace; refused: string[] }> {
  const dir = join(reelDir(currentReel()), 'reference')
  mkdirSync(dir, { recursive: true })
  const videos = [...new Set(Array.isArray(paths) ? paths : [])].filter(
    (p): p is string => typeof p === 'string' && kindOf(p) === 'video' && isFile(p)
  )
  ensureRoom(videos.slice(0, Math.max(0, REFERENCE_LIMIT - listReferences().length)), dir)
  const refused: string[] = []
  for (const p of videos) {
    // counted again for each file: a link download may have landed one meanwhile
    if (listReferences().length >= REFERENCE_LIMIT) {
      refused.push(basename(p))
      continue
    }
    for (;;) {
      const target = join(dir, freeName(basename(p), readdirSync(dir)))
      try {
        await copyFile(p, target, constants.COPYFILE_EXCL)
        break
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'EEXIST') continue // another file took the name meanwhile
        rmSync(target, { force: true }) // never leave half a copy behind
        throw e
      }
    }
  }
  return { workspace: getWorkspace(), refused }
}
