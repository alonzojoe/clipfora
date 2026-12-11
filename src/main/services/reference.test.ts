import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'

// the reels live under a temp ~/Movies and userData
const home = mkdtempSync(join(tmpdir(), 'clipfora-reference-'))
vi.mock('electron', () => ({ app: { getPath: () => home } }))

const { createReel, reelDir } = await import('./reels')
const { addReferences } = await import('./workspace')

const file = (name: string): string => {
  const p = join(home, name)
  writeFileSync(p, 'x')
  return p
}

test('several reference videos are copied in, non-videos skipped and clashing names numbered', async () => {
  const reel = createReel()
  const dir = join(reelDir(reel), 'reference')
  writeFileSync(join(dir, 'hook.mp4'), 'x')
  const { refused } = await addReferences([
    file('hook.mp4'),
    file('captions.mov'),
    file('notes.txt')
  ])
  expect(readdirSync(dir).sort()).toEqual(['captions.mov', 'hook-2.mp4', 'hook.mp4'])
  expect(refused).toEqual([])
})

test('a reel holds at most five reference videos, the rest are refused', async () => {
  const reel = createReel()
  const dir = join(reelDir(reel), 'reference')
  for (const n of [1, 2, 3, 4]) writeFileSync(join(dir, `old-${n}.mp4`), 'x')
  const { workspace, refused } = await addReferences([file('fifth.mp4'), file('sixth.mp4')])
  expect(workspace.reference.map((r) => r.name)).toContain('fifth.mp4')
  expect(readdirSync(dir)).toHaveLength(5)
  expect(refused).toEqual(['sixth.mp4'])
})
