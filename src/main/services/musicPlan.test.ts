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

const F = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo'
const lines = [
  { file: '/a.mp3', start: 1.5 },
  { file: '/b.mp3', start: 6 }
]

test('voiceovers alone join the clip sound, each from its start', () => {
  expect(soundMix(clip, null, lines, true)).toEqual({
    inputs: ['-i', '/a.mp3', '-i', '/b.mp3'],
    filter:
      `[0:a]${F}[c];[1:a]${F},adelay=1500:all=1[l0];[2:a]${F},adelay=6000:all=1[l1];` +
      '[c][l0][l1]amix=inputs=3:duration=longest:normalize=0,apad,atrim=0:20[out]'
  })
})

test('a silent clip with one voiceover gets just the line', () => {
  expect(soundMix({ seconds: 8, audio: false }, null, lines.slice(0, 1), true)?.filter).toBe(
    `[1:a]${F},adelay=1500:all=1[l0];[l0]apad,atrim=0:8[out]`
  )
})

test('the music ducks under the clip sound and the voiceovers together', () => {
  const m = soundMix({ seconds: 8, audio: false }, { song: '/song.mp3', music }, lines, true)
  expect(m?.inputs).toEqual([
    '-ss',
    '12',
    '-stream_loop',
    '-1',
    '-i',
    '/song.mp3',
    '-i',
    '/a.mp3',
    '-i',
    '/b.mp3'
  ])
  expect(m?.filter).toBe(
    `[2:a]${F},adelay=1500:all=1[l0];[3:a]${F},adelay=6000:all=1[l1];` +
      '[l0][l1]amix=inputs=2:duration=longest:normalize=0,apad,atrim=0:8[speech];' +
      `[speech]${F},apad,atrim=0:8,asplit[voice][key];` +
      `[1:a]${F},atrim=0:8,volume=0.3[song];` +
      '[song][key]sidechaincompress=threshold=0.03:ratio=4:attack=40:release=500[ducked];' +
      '[ducked]afade=t=out:st=6:d=2[faded];[voice][faded]amix=inputs=2:duration=first:normalize=0[out]'
  )
})

test('the preview music ducks under the voiceovers, which play beside it', () => {
  const layer = { song: '/song.mp3', music }
  expect(soundMix(clip, layer, lines, false)?.filter).toContain('[speech]')
  expect(soundMix(clip, layer, lines, false)?.filter).not.toContain('[voice]')
  // a song that does not duck does not need them
  expect(
    soundMix(clip, { song: '/song.mp3', music: { ...music, duck: false } }, lines, false)
  ).toEqual(soundMix(clip, { song: '/song.mp3', music: { ...music, duck: false } }, [], false))
})
