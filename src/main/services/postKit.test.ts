import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { vi } from 'vitest'

// the reels live under a temp ~/Movies and userData
const home = mkdtempSync(join(tmpdir(), 'clipfora-postkit-'))
vi.mock('electron', () => ({ app: { getPath: () => home } }))

const { listClips, listExports } = await import('./clips')
const { createReel, reelDir } = await import('./reels')
const { getPostKit, postedPostKit, remindSubmit, tickPostKit } = await import('./postKit')

const KIT = 'Caption:\nPost less. #ad\n\nChecklist:\n- [ ] say @brand\n'

/** A reel with one clip and one export, each with a post kit. */
function reel(): { dir: string; clip: string; exported: string } {
  const dir = reelDir(createReel())
  mkdirSync(join(dir, 'clips', 'long'), { recursive: true })
  writeFileSync(join(dir, 'clips', 'long', '01-a.mp4'), 'x')
  writeFileSync(join(dir, 'clips', 'long', '01-a.post.txt'), KIT)
  writeFileSync(join(dir, 'output', '01-a-final-edit.mp4'), 'x')
  writeFileSync(join(dir, 'output', '01-a-final-edit.post.txt'), KIT)
  return { dir, clip: listClips()[0].id, exported: listExports()[0].id }
}

test('the post kit beside a clip or an export is read by its id', () => {
  const { clip, exported } = reel()
  expect(getPostKit(clip)?.caption).toBe('Post less. #ad')
  expect(getPostKit(exported)?.checklist).toEqual([{ done: false, text: 'say @brand' }])
})

test('an unknown id, or a clip without a kit, has no post kit', () => {
  const { dir } = reel()
  writeFileSync(join(dir, 'clips', 'long', '02-b.mp4'), 'x')
  expect(getPostKit(listClips().find((c) => c.name === '02-b.mp4')?.id)).toBeNull()
  expect(getPostKit('../../etc/passwd')).toBeNull()
  expect(getPostKit(42)).toBeNull()
})

test('a tick and the posted time are saved in the kit file', () => {
  const { dir, clip } = reel()
  expect(tickPostKit(clip, 'say @brand', true)?.checklist[0].done).toBe(true)
  const at = Date.parse('2026-12-24T10:00:00.000Z')
  expect(postedPostKit(clip, at)?.postedAt).toBe(at)
  expect(readFileSync(join(dir, 'clips', 'long', '01-a.post.txt'), 'utf8')).toBe(
    'Posted: 2026-12-24T10:00:00.000Z\nCaption:\nPost less. #ad\n\nChecklist:\n- [x] say @brand\n'
  )
  expect(tickPostKit('nope', 'say @brand', true)).toBeNull()
})

test('a reminder comes 5 minutes before the submit window closes, once per clip', () => {
  vi.useFakeTimers()
  const { clip } = reel()
  const said: string[] = []
  const at = Date.now()
  remindSubmit(clip, at, (name) => said.push(name))
  // posting again moves the reminder instead of adding one
  remindSubmit(clip, at + 60_000, (name) => said.push(name))
  vi.advanceTimersByTime(25 * 60_000)
  expect(said).toEqual([])
  vi.advanceTimersByTime(60_000)
  expect(said).toEqual(['01-a.mp4'])
  vi.advanceTimersByTime(60 * 60_000)
  expect(said).toHaveLength(1)
  // a window that has less than 5 minutes left gets no reminder
  remindSubmit(clip, at - 28 * 60_000, (name) => said.push(name))
  vi.advanceTimersByTime(60 * 60_000)
  expect(said).toHaveLength(1)
  vi.useRealTimers()
})
