import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'

// reels.ts asks Electron where ~/Movies and userData are; a temp folder stands in for both
const home = mkdtempSync(join(tmpdir(), 'clipfora-reels-'))
vi.mock('electron', () => ({ app: { getPath: () => home } }))

const { isReelName, nextReelName, reelDir } = await import('./reels')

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
