import { chmodSync, linkSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'

// the reels live under a temp ~/Movies and userData
const home = mkdtempSync(join(tmpdir(), 'clipfora-safety-'))
vi.mock('electron', () => ({ app: { getPath: () => home } }))

const { createReel, reelDir } = await import('./reels')
const { loginShell, stopAll } = await import('./shell')
const { getWorkspace, importFiles, setText } = await import('./workspace')

test('a save swaps a whole new file in, so a crash never leaves half of one', () => {
  const dir = reelDir(createReel())
  setText('info', 'my brief')
  // a second name for the file on disk: written in place it would change too, swapped out it keeps the old text
  linkSync(join(dir, 'reel.json'), join(home, 'before.json'))
  setText('info', 'a new brief')
  expect(getWorkspace().info).toBe('a new brief')
  expect(readFileSync(join(home, 'before.json'), 'utf8')).toContain('my brief')
  expect(readdirSync(dir).filter((f) => f.includes('.json'))).toEqual(['reel.json'])
})

test('a file that cannot be copied does not lose the ones copied before it', async () => {
  const dir = reelDir(createReel())
  for (const name of ['good.png', 'locked.png']) writeFileSync(join(home, name), 'x')
  chmodSync(join(home, 'locked.png'), 0)
  await expect(importFiles([join(home, 'good.png'), join(home, 'locked.png')])).rejects.toThrow()
  expect(readdirSync(join(dir, 'media'))).toEqual(['good.png'])
  expect(getWorkspace().resources.map((r) => r.name)).toEqual(['good.png'])
})

test('a character cut between two pieces of output arrives whole', async () => {
  const p = loginShell(`printf '\\xf0\\x9f'; sleep 0.2; printf '\\x98\\x80'`)
  let out = ''
  p.stdout?.on('data', (b: string) => {
    out += b
  })
  await new Promise((r) => p.on('close', r))
  expect(out).toContain('😀')
})

test('quitting stops every command, the ones in their own group and the ones that are not', async () => {
  const jobs = [loginShell('sleep 30 && true', { detached: true }), loginShell('sleep 30')]
  // the next step of a job, started when the first one ends
  jobs[0].on('exit', () => jobs.push(loginShell('sleep 30')))
  await stopAll()
  expect(jobs.map((p) => p.exitCode !== null || p.signalCode !== null)).toEqual([true, true, true])
})
