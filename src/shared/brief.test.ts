import { expect, test } from 'vitest'
import { fmtSize, fmtTime } from '../renderer/src/lib/format'
import { buildBrief, voiceoverNote } from './brief'
import type { Resource } from './types'

const file = (path: string, missing = false): Resource => ({
  id: path,
  path,
  name: path.split('/').pop() ?? path,
  kind: 'video',
  size: 1,
  url: `clip://media/${path}`,
  missing,
  transcript: null
})

test('the brief joins info, files and prompt in that order', () => {
  const brief = buildBrief(' Tag @brand. ', [file('/Movies/a.mp4')], 'Five clips, 30 seconds each')
  expect(brief).toBe(
    [
      'Make vertical 9:16 clips (1080 x 1920).',
      'Campaign info:\nTag @brand.',
      'Source files (the footage to clip):\n- /Movies/a.mp4',
      'What to make:\nFive clips, 30 seconds each'
    ].join('\n\n')
  )
})

test('empty parts and missing files are left out', () => {
  expect(buildBrief('', [file('/Movies/gone.mp4', true)], '  ')).toBe(
    'Make vertical 9:16 clips (1080 x 1920).'
  )
})

test('a transcribed file lists its transcript under it', () => {
  const done = { ...file('/Movies/a.mp4'), transcript: '/Clipfora/transcripts/a.srt' }
  expect(buildBrief('', [done], 'Clip it')).toContain(
    'Source files (the footage to clip):\n- /Movies/a.mp4\n  transcript: /Clipfora/transcripts/a.srt'
  )
})

test('time and size read the way the panels show them', () => {
  expect(fmtTime(77.2)).toBe('01:17.20')
  expect(fmtTime(-1)).toBe('00:00.00')
  expect(fmtSize(512)).toBe('512 B')
  expect(fmtSize(1536)).toBe('1.5 KB')
  expect(fmtSize(3 * 1024 ** 3)).toBe('3.0 GB')
})

test('finished clips are listed so the agent knows what exists', () => {
  const clip = {
    id: 'a/01',
    path: '/reel/clips/a/01-first.mp4',
    name: '01-first.mp4',
    title: 'First sale',
    source: '/Movies/a.mp4',
    start: 12.5,
    end: 40,
    size: 1,
    url: ''
  }
  expect(buildBrief('', [], 'More', [clip])).toContain(
    'Finished clips (already made, remake one only when asked):\n- /reel/clips/a/01-first.mp4: First sale, 12.5s to 40s of /Movies/a.mp4'
  )
})

test('reference videos are listed as a style to copy', () => {
  expect(buildBrief('', [], 'Clip it', [], [{ path: '/reel/reference/style.mp4' }])).toContain(
    'Reference videos (copy their editing style, never their footage):\n- /reel/reference/style.mp4'
  )
})

test('the clip count tells the agent how many clips to make', () => {
  expect(buildBrief('', [], 'Best moments', [], [], 3)).toContain(
    'Clips to make: 3. A request for a remake, a join or its own number of clips comes first.\n\nWhat to make:\nBest moments'
  )
})

test('each reference video is listed with its note', () => {
  const brief = buildBrief(
    '',
    [],
    'Clip it',
    [],
    [
      { path: '/reel/reference/look.mp4', note: '' },
      { path: '/reel/reference/pacing.mp4', note: 'captions only' }
    ]
  )
  expect(brief).toContain(
    '- /reel/reference/look.mp4\n- /reel/reference/pacing.mp4 (copy: captions only)'
  )
})

test('songs and images are not footage, and the music layer is left to the app', () => {
  const song: Resource = { ...file('/Movies/song.mp3'), kind: 'audio' }
  const logo: Resource = { ...file('/Movies/logo.png'), kind: 'image' }
  const brief = buildBrief('', [file('/Movies/a.mp4'), song, logo], '', [], [], 1, song.id)
  expect(brief).toContain('Source files (the footage to clip):\n- /Movies/a.mp4\n\n')
  expect(brief).toContain(
    'Other files (not footage, use one only when asked):\n- /Movies/logo.png\n\n'
  )
  expect(brief).toContain(
    'Music layer (the app adds it on export, never put it in a clip):\n- /Movies/song.mp3'
  )
})

test('the open clip lists its voiceovers, which the app adds on export', () => {
  expect(voiceoverNote([])).toBe('')
  expect(
    voiceoverNote([
      { id: 'a', text: 'Wait for it', start: 1.5, url: '' },
      { id: 'b', text: 'Told you', start: 12, url: '' }
    ])
  ).toBe(
    '\nIts voiceovers, which the app mixes in on export: “Wait for it” at 1.5 s, “Told you” at 12 s'
  )
})
