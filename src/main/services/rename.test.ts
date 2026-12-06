import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'

// the reels live under a temp ~/Movies and userData
const home = mkdtempSync(join(tmpdir(), 'clipfora-rename-'))
vi.mock('electron', () => ({ app: { getPath: () => home } }))

const { createReel, reelDir } = await import('./reels')
const { getReel } = await import('./settings')
const { nameAfterTopic } = await import('./workspace')

test('an auto-named reel takes its brief title, and the paths saved in it move along', () => {
  const reel = createReel()
  const dir = reelDir(reel)
  const media = join(dir, 'media', 'long.mp4')
  writeFileSync(media, 'x')
  writeFileSync(
    join(dir, 'reel.json'),
    JSON.stringify({
      resources: [{ id: 'a', path: media }],
      info: '# **Vice City Clip Challenge**',
      prompt: ''
    })
  )
  mkdirSync(join(dir, 'clips', 'long'), { recursive: true })
  writeFileSync(
    join(dir, 'clips', 'long', 'clips.json'),
    JSON.stringify({ source: media, clips: [] })
  )

  const name = nameAfterTopic(reel)
  expect(name).toBe('vice-city-clip-challenge')
  const to = reelDir(name)
  expect(existsSync(dir)).toBe(false)
  const saved = JSON.parse(readFileSync(join(to, 'reel.json'), 'utf8'))
  expect(saved.resources[0].path).toBe(join(to, 'media', 'long.mp4'))
  const manifest = JSON.parse(readFileSync(join(to, 'clips', 'long', 'clips.json'), 'utf8'))
  expect(manifest.source).toBe(join(to, 'media', 'long.mp4'))
  expect(getReel()).toBe(name)
  // a reel the user named, or one already renamed, keeps its name
  expect(nameAfterTopic(name)).toBe(name)
})
