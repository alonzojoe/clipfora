import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'

// reels.ts asks Electron where ~/Movies and userData are; a temp folder stands in for both
const home = mkdtempSync(join(tmpdir(), 'clipfora-reels-'))
vi.mock('electron', () => ({ app: { getPath: () => home } }))

const { isAutoName, isReelName, nextReelName, reelDir, topicName } = await import('./reels')

test('new reels are numbered from new-reel upwards, skipping names in use', () => {
  expect(nextReelName([])).toBe('new-reel')
  expect(nextReelName(['new-reel'])).toBe('new-reel-2')
  expect(nextReelName(['new-reel', 'new-reel-2', 'new-reel-4'])).toBe('new-reel-3')
  expect(nextReelName(['launch-week'])).toBe('new-reel')
})

test('only lowercase slugs are reel names', () => {
  expect(isReelName('new-reel-2')).toBe(true)
  expect(isReelName('summer-drop')).toBe(true)
  for (const bad of [
    '',
    '..',
    '../x',
    'a/b',
    '.hidden',
    'Big Reel',
    '-lead',
    'x'.repeat(65),
    42,
    null
  ]) {
    expect(isReelName(bad)).toBe(false)
  }
})

test('a reel folder always sits inside the reels folder', () => {
  expect(reelDir('new-reel')).toBe(join(home, 'Clipfora', 'reels', 'new-reel'))
  expect(() => reelDir('../escape')).toThrow()
  expect(() => reelDir('a/b')).toThrow()
})

test('a reel is named after its brief title, else its first file', () => {
  expect(topicName('# **Vice City Clip Challenge**\n\nClip it.', [])).toBe(
    'vice-city-clip-challenge'
  )
  expect(topicName('', ['/reel/media/GTA 6： Night Drive (4K) [IuHt5BkE7TA].mp4'])).toBe(
    'gta-6-night-drive-4k'
  )
  expect(topicName('  \n', [])).toBeNull()
  expect(topicName('', ['/media/new-reel-2.mp4'])).toBeNull()
  expect(topicName('A very long campaign brief title that keeps going past the limit', [])).toBe(
    'a-very-long-campaign-brief-title-that-keeps'
  )
  expect(isAutoName('new-reel-7')).toBe(true)
  expect(isAutoName('vice-city')).toBe(false)
})

test('deleting a reel removes its folder and the next newest opens', async () => {
  const { createReel, currentReel, deleteReel } = await import('./reels')
  const { existsSync } = await import('node:fs')
  const keep = createReel()
  const gone = createReel()
  expect(currentReel()).toBe(gone)
  deleteReel(gone)
  expect(existsSync(reelDir(gone))).toBe(false)
  expect(existsSync(reelDir(keep))).toBe(true)
  expect(currentReel()).not.toBe(gone)
})

test('a new reel starts with one clip to make', async () => {
  const { createReel } = await import('./reels')
  const { getClipCount, setClipCount } = await import('./settings')
  setClipCount(4)
  createReel()
  expect(getClipCount()).toBe(1)
})
