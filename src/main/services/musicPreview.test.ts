import { chmodSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'

// the reels live under a temp ~/Movies and userData, and the shell only writes the file ffmpeg would
const home = mkdtempSync(join(tmpdir(), 'clipfora-beds-'))
vi.mock('electron', () => ({ app: { getPath: () => home } }))
const shell = join(home, 'shell.sh')
writeFileSync(
  shell,
  `#!/bin/bash
case "$3" in
  *ffprobe*) echo '{"format":{"duration":"5"},"streams":[{"codec_type":"audio"}]}' ;;
  *) eval "set -- $3"; echo x > "\${!#}" ;;
esac
`
)
chmodSync(shell, 0o755)
process.env.SHELL = shell

const { listClips } = await import('./clips')
const { musicPath, previewMusic } = await import('./music')
const { createReel, reelDir } = await import('./reels')
const { getWorkspace, importFiles, setMusic } = await import('./workspace')

test('a new start point replaces the old render of the same clip, and leaves the other clips alone', async () => {
  const dir = reelDir(createReel())
  const clips = join(dir, 'clips', 'long')
  mkdirSync(clips, { recursive: true })
  for (const name of ['a.mp4', 'b.mp4']) writeFileSync(join(clips, name), 'x')
  writeFileSync(join(home, 'song.mp3'), 'x')
  await importFiles([join(home, 'song.mp3')])
  const { id } = getWorkspace().resources[0]
  const music = { id, volume: 0.3, start: 0, duck: true, fade: true }
  const [a, b] = listClips()

  setMusic(music)
  const first = await previewMusic(a.id)
  await previewMusic(b.id)
  expect(await previewMusic(a.id)).toBe(first) // not rendered again
  setMusic({ ...music, start: 4 })
  const second = await previewMusic(a.id)
  expect(second).not.toBe(first)
  expect(musicPath(second?.split('/').pop())).not.toBeNull()
  expect(readdirSync(join(dir, 'work', '.music'))).toHaveLength(2)
})
