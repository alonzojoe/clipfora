import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'

// the reels live under a temp ~/Movies and userData
const home = mkdtempSync(join(tmpdir(), 'clipfora-music-'))
vi.mock('electron', () => ({ app: { getPath: () => home } }))

const { createReel } = await import('./reels')
const { getWorkspace, importFiles, removeResource, setMusic } = await import('./workspace')

const add = async (name: string): Promise<string> => {
  const path = join(home, name)
  writeFileSync(path, 'x')
  const { resources } = await importFiles([path])
  return resources.find((r) => r.name === name)?.id ?? ''
}

test('the music layer is saved with the reel and goes when its song is removed', async () => {
  createReel()
  expect(getWorkspace().music).toBeNull()
  const id = await add('song.mp3')
  const music = { id, volume: 0.4, start: 8, duck: false, fade: true }
  setMusic(music)
  expect(getWorkspace().music).toEqual(music)
  removeResource(id)
  expect(getWorkspace().music).toBeNull()
})

test('only an imported song can be the music layer, with its numbers kept in range', async () => {
  createReel()
  setMusic({ id: await add('logo.png'), volume: 1, start: 0, duck: true, fade: true })
  expect(getWorkspace().music).toBeNull()
  const id = await add('loud.mp3')
  setMusic({ id, volume: 9, start: -3, duck: true, fade: true })
  expect(getWorkspace().music).toMatchObject({ volume: 1, start: 0 })
  setMusic({ id, volume: 'loud', start: 0 })
  expect(getWorkspace().music).toBeNull()
  setMusic(null)
  expect(getWorkspace().music).toBeNull()
})
