import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

/** Save `text` in one step: written beside `path`, then swapped in, so a crash never leaves half a file. */
export function saveText(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(`${path}.tmp`, text)
  renameSync(`${path}.tmp`, path)
}

/** Save `value` as JSON in one step, as saveText does. */
export const saveJson = (path: string, value: unknown): void =>
  saveText(path, JSON.stringify(value, null, 2))
