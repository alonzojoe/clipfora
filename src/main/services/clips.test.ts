import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'

// clips.ts asks Electron where ~/Movies is; a temp folder stands in for it
const home = mkdtempSync(join(tmpdir(), 'clipfora-'))
vi.mock('electron', () => ({ app: { getPath: () => home } }))

const { toClip } = await import('./clips')

test('toClip accepts a video that sits next to its manifest', () => {
  writeFileSync(join(home, '01-hook.mp4'), 'x')
  const clip = toClip(home, '/Movies/long.mp4', {
    file: '01-hook.mp4',
    start: 12.5,
    end: 47,
    title: ' The hook '
  })
  expect(clip).toMatchObject({
    name: '01-hook.mp4',
    title: 'The hook',
    source: '/Movies/long.mp4',
    start: 12.5,
    end: 47
  })
  // the version changes when the clip is remade, so the preview reloads it
  expect(clip?.url).toMatch(new RegExp(`^clip://clip/${clip?.id}\\?v=\\d+$`))
})

test('toClip refuses paths, other file types, bad times and missing files', () => {
  writeFileSync(join(home, 'notes.txt'), 'x')
  expect(toClip(home, '', { file: '../01-hook.mp4', start: 0, end: 5 })).toBeNull()
  expect(toClip(home, '', { file: '/etc/passwd', start: 0, end: 5 })).toBeNull()
  expect(toClip(home, '', { file: 'notes.txt', start: 0, end: 5 })).toBeNull()
  expect(toClip(home, '', { file: '01-hook.mp4', start: 5, end: 5 })).toBeNull()
  expect(toClip(home, '', { file: '01-hook.mp4', start: '0', end: 5 })).toBeNull()
  expect(toClip(home, '', { file: 'missing.mp4', start: 0, end: 5 })).toBeNull()
})

test('listClips keeps clip videos the manifest leaves out', async () => {
  const { listClips } = await import('./clips')
  const { reelDir } = await import('./reels')
  const dir = join(reelDir('kept'), 'clips', 'long')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, '01-first.mp4'), 'x')
  writeFileSync(join(dir, '02-second.mp4'), 'x')
  writeFileSync(join(dir, '02-second.post.txt'), 'x')
  writeFileSync(
    join(dir, 'clips.json'),
    JSON.stringify({ source: '/long.mp4', clips: [{ file: '02-second.mp4', start: 1, end: 9 }] })
  )
  const clips = listClips('kept')
  expect(clips.map((c) => [c.name, c.start, c.end])).toEqual([
    ['02-second.mp4', 1, 9],
    ['01-first.mp4', 0, 0]
  ])
})
