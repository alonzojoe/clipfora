import type { Clip } from './types'

const folder = (path: string): string => path.slice(0, path.lastIndexOf('/'))

/**
 * The clips to watch together with the open video: those made from it, or, with a clip open, its siblings. The agent
 * keeps one folder per long video, so the folder is the set, clips its manifest leaves out included. With an export
 * open, every export of the reel.
 */
export function clipSet(openPath: string | null, clips: Clip[], exports: Clip[]): Clip[] {
  if (!openPath) return []
  if (exports.some((e) => e.path === openPath))
    return [...exports].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  const folders = new Set(
    clips.filter((c) => c.path === openPath || c.source === openPath).map((c) => folder(c.path))
  )
  return clips.filter((c) => folders.has(folder(c.path)))
}
