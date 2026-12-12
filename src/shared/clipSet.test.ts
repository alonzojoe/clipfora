import { expect, test } from 'vitest'
import { clipSet } from './clipSet'
import type { Clip } from './types'

const clip = (path: string, source = ''): Clip => ({
  id: path,
  path,
  name: path.split('/').at(-1) ?? '',
  title: '',
  source,
  start: 0,
  end: 10,
  size: 1,
  url: ''
})
const names = (set: Clip[]): string[] => set.map((c) => c.name)

const long = '/reel/media/long.mp4'
const clips = [
  clip('/reel/clips/long/01.mp4', long),
  clip('/reel/clips/long/02.mp4', long),
  clip('/reel/clips/long/03.mp4'), // left out of the manifest, so its source is unknown
  clip('/reel/clips/other/01.mp4', '/reel/media/other.mp4')
]
const exports = [clip('/reel/output/10-b.mp4'), clip('/reel/output/2-a.mp4')]

test('a long video and each of its clips open the same clip set', () => {
  const set = ['01.mp4', '02.mp4', '03.mp4']
  expect(names(clipSet(long, clips, exports))).toEqual(set)
  expect(names(clipSet('/reel/clips/long/03.mp4', clips, exports))).toEqual(set)
})

test('an export opens every export, in name order', () => {
  expect(names(clipSet('/reel/output/10-b.mp4', clips, exports))).toEqual(['2-a.mp4', '10-b.mp4'])
})

test('a video with no clips, such as a reference video, has no clip set', () => {
  expect(clipSet('/reel/reference/style.mp4', clips, exports)).toEqual([])
  expect(clipSet(null, clips, exports)).toEqual([])
})
