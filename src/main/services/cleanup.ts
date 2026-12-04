import { existsSync, lstatSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

/** The heavy leftovers of a finished reel. output/, reference/ and reel.json are never touched. */
const LEFTOVERS = ['media', 'transcripts', 'assets', 'work'] as const

export type CleanupPlan = { folders: { name: string; bytes: number }[]; bytes: number }

/** Bytes under a path, links counted as themselves so nothing outside the reel is followed. */
function size(path: string): number {
  if (!existsSync(path)) return 0
  const st = lstatSync(path)
  if (!st.isDirectory()) return st.size
  return readdirSync(path).reduce((n, f) => n + size(join(path, f)), 0)
}

/** The agent's previews in clips/ (videos, covers, manifests), all of them by path. Post kits (.post.txt) stay. */
function previews(dir: string): string[] {
  const walk = (path: string): string[] =>
    !existsSync(path)
      ? []
      : lstatSync(path).isDirectory()
        ? readdirSync(path).flatMap((f) => walk(join(path, f)))
        : path.endsWith('.post.txt')
          ? []
          : [path]
  return walk(join(dir, 'clips'))
}

/** What cleaning a reel folder would delete, and the space it frees. */
export function planCleanup(dir: string): CleanupPlan {
  const folders = [
    ...LEFTOVERS.map((name) => ({ name, bytes: size(join(dir, name)) })),
    { name: 'clips', bytes: previews(dir).reduce((n, f) => n + size(f), 0) }
  ].filter((f) => f.bytes > 0)
  return { folders, bytes: folders.reduce((n, f) => n + f.bytes, 0) }
}

/** Empty the leftover folders of a reel folder (they stay, empty) and return the bytes freed. */
export function cleanReel(dir: string): number {
  const { bytes } = planCleanup(dir)
  for (const name of LEFTOVERS) {
    const sub = join(dir, name)
    if (!existsSync(sub)) continue
    rmSync(sub, { recursive: true, force: true })
    mkdirSync(sub)
  }
  for (const f of previews(dir)) rmSync(f, { force: true })
  return bytes
}

/** 2.3 GB, 41.0 MB, 12 KB: for the confirm dialog. */
export function sizeText(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}
