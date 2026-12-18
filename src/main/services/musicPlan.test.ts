import { expect, test } from 'vitest'
import type { Music } from '../../shared/types'
import { musicFilter, songInput, soundMix } from './musicPlan'

const music: Music = { id: 's', volume: 0.3, start: 12, duck: true, fade: true }
const clip = { seconds: 20, audio: true }

test('the song starts at its start point and repeats when it runs out', () => {
  expect(songInput('/song.mp3', music).join(' ')).toBe('-ss 12 -stream_loop -1 -i /song.mp3')
})

test('an export mixes the song at its volume under the clip sound', () => {
  const graph = musicFilter(music, clip, true)
  expect(graph).toContain('volume=0.3')
  expect(graph).toContain('sidechaincompress')
  expect(graph).toContain('afade=t=out:st=18:d=2')
  expect(graph).toMatch(/\[voice\]\[faded\]amix=inputs=2:duration=first:normalize=0\[out\]$/)
})

test('the preview gets the song alone, at full volume', () => {
  const graph = musicFilter(music, clip, false)
  expect(graph).toContain('sidechaincompress')
  expect(graph).not.toContain('volume=')
  expect(graph).not.toContain('[voice]')
})

test('a silent clip gets the song with nothing to duck under', () => {
  const graph = musicFilter(music, { seconds: 4, audio: false }, true)
  expect(graph).not.toContain('[0:a]')
  expect(graph).not.toContain('sidechaincompress')
  expect(graph).toContain('afade=t=out:st=3:d=1')
})

test('with no voiceovers the sound mix is the music layer, as an export and as a preview', () => {
  const layer = { song: '/song.mp3', music }
  expect(soundMix(clip, layer, [], true)).toEqual({
    inputs: ['-ss', '12', '-stream_loop', '-1', '-i', '/song.mp3'],
    filter:
      '[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=0:20,asplit[voice][key];' +
      '[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:20,volume=0.3[song];' +
      '[song][key]sidechaincompress=threshold=0.03:ratio=4:attack=40:release=500[ducked];' +
      '[ducked]afade=t=out:st=18:d=2[faded];[voice][faded]amix=inputs=2:duration=first:normalize=0[out]'
  })
  expect(soundMix(clip, layer, [], false)?.filter).not.toContain('volume=')
})

test('with nothing to add there is no sound mix', () => {
  expect(soundMix(clip, null, [], true)).toBeNull()
})
