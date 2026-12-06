import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { cleanReel, planCleanup } from './cleanup'

/** A reel folder with a file of `bytes` in each place, nested where the agent nests them. */
function reel(): string {
  const dir = mkdtempSync(join(tmpdir(), 'clipfora-clean-'))
  const put = (path: string, bytes: number): void => {
    mkdirSync(join(dir, path, '..'), { recursive: true })
    writeFileSync(join(dir, path), Buffer.alloc(bytes))
  }
  put('media/stream.mp4', 5000)
  put('transcripts/abc.srt', 300)
  put('assets/brand/logo.png', 200)
  put('work/stream.wav', 1000)
  put('clips/stream/01-hook.mp4', 700)
  put('clips/stream/clips.json', 50)
  put('clips/stream/01-hook.post.txt', 30)
  put('output/01-hook-30fps.mp4', 800)
  put('reel.json', 40)
  return dir
}

test('the plan lists only the leftovers, with their sizes', () => {
  const plan = planCleanup(reel())
  expect(plan.folders).toEqual([
    { name: 'media', bytes: 5000 },
    { name: 'transcripts', bytes: 300 },
    { name: 'assets', bytes: 200 },
    { name: 'work', bytes: 1000 },
    { name: 'clips', bytes: 750 }
  ])
  expect(plan.bytes).toBe(7250)
})

test('cleaning empties the leftovers and previews, and keeps post kits, exports and the brief', () => {
  const dir = reel()
  expect(cleanReel(dir)).toBe(7250)
  for (const gone of ['media', 'transcripts', 'assets', 'work']) {
    expect(readdirSync(join(dir, gone))).toEqual([])
  }
  expect(existsSync(join(dir, 'clips/stream/01-hook.mp4'))).toBe(false)
  expect(existsSync(join(dir, 'clips/stream/clips.json'))).toBe(false)
  expect(existsSync(join(dir, 'clips/stream/01-hook.post.txt'))).toBe(true)
  expect(existsSync(join(dir, 'output/01-hook-30fps.mp4'))).toBe(true)
  expect(existsSync(join(dir, 'reel.json'))).toBe(true)
})

test('a reel with no leftovers has nothing to clean', () => {
  const dir = mkdtempSync(join(tmpdir(), 'clipfora-clean-'))
  expect(planCleanup(dir).bytes).toBe(0)
  expect(cleanReel(dir)).toBe(0)
})

test('emptying everything clears every folder and keeps only the brief', () => {
  const dir = reel()
  mkdirSync(join(dir, 'reference'))
  writeFileSync(join(dir, 'reference/style.mp4'), Buffer.alloc(90))
  expect(planCleanup(dir, true).folders.map((f) => f.name)).toEqual([
    'media',
    'transcripts',
    'assets',
    'clips',
    'work',
    'output',
    'reference'
  ])
  expect(cleanReel(dir, true)).toBe(5000 + 300 + 200 + 780 + 1000 + 800 + 90)
  for (const gone of ['media', 'transcripts', 'assets', 'clips', 'work', 'output', 'reference']) {
    expect(readdirSync(join(dir, gone))).toEqual([])
  }
  expect(existsSync(join(dir, 'reel.json'))).toBe(true)
})
