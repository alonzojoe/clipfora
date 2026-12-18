import { randomUUID } from 'node:crypto'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Workspace } from '../../shared/types'
import { clipPath } from './clips'
import { speak } from './elevenlabs'
import { kindOf } from './media'
import { currentReel } from './reels'
import {
  addVoiceover,
  changeVoiceover,
  getWorkspace,
  resourcePath,
  voiceoverFile
} from './workspace'

/** The longest line, so a paste by mistake cannot spend a month of credits. */
const MAX_LINE = 1000

/**
 * Speak `text` with ElevenLabs and lay it on the clip or imported video `id` at `start` seconds. The line costs
 * about one credit per character. Throws with the reason when nothing was made.
 */
export async function makeVoiceover(
  id: unknown,
  text: unknown,
  start: unknown,
  request: typeof fetch = fetch
): Promise<Workspace> {
  const path = clipPath(id) ?? resourcePath(id)
  if (!path || kindOf(path) !== 'video') throw new Error('Open a clip to add a voiceover')
  const words = typeof text === 'string' ? text.trim().slice(0, MAX_LINE) : ''
  if (!words) throw new Error('Type the line to speak')
  const at = typeof start === 'number' && Number.isFinite(start) ? Math.max(0, start) : 0
  const { audio, voice } = await speak(words, request)
  const line = { id: randomUUID(), text: words, start: Math.round(at * 100) / 100, voice }
  const file = voiceoverFile(currentReel(), line.id)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, audio)
  addVoiceover(path, line)
  return getWorkspace()
}

/** Move the voiceover `id` to start `start` seconds into its clip. */
export function moveVoiceover(id: unknown, start: unknown): Workspace {
  const at = typeof start === 'number' && Number.isFinite(start) ? Math.max(0, start) : 0
  changeVoiceover(id, (l) => ({ ...l, start: Math.round(at * 100) / 100 }))
  return getWorkspace()
}

/** Delete the voiceover `id` and its audio. */
export function deleteVoiceover(id: unknown): Workspace {
  changeVoiceover(id, () => null)
  rmSync(voiceoverFile(currentReel(), String(id)), { force: true })
  return getWorkspace()
}
