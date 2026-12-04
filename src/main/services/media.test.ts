import { expect, test } from 'vitest'
import { freeName, importable, kindOf, mimeOf, optimizeArgs, videoPlan } from './media'

test('kindOf reads the extension, whatever its case', () => {
  expect(kindOf('/Movies/Stream.MP4')).toBe('video')
  expect(kindOf('/Music/voice.m4a')).toBe('audio')
  expect(kindOf('/Pictures/logo.png')).toBe('image')
  expect(kindOf('/Documents/notes.txt')).toBeNull()
})

test('mimeOf falls back to a binary type', () => {
  expect(mimeOf('/a/b.mov')).toBe('video/quicktime')
  expect(mimeOf('/a/b.xyz')).toBe('application/octet-stream')
})

test('importable refuses relative paths, unknown types and hidden folders', () => {
  expect(importable('/Users/joe/Movies/stream.mp4')).toBe(true)
  expect(importable('Movies/stream.mp4')).toBe(false)
  expect(importable('/Users/joe/notes.txt')).toBe(false)
  expect(importable('/Users/joe/.ssh/key.png')).toBe(false)
})

test('freeName keeps the name when it is free', () => {
  expect(freeName('stream.mp4', [])).toBe('stream.mp4')
  expect(freeName('stream.mp4', ['other.mp4'])).toBe('stream.mp4')
})

test('freeName numbers a clashing name instead of overwriting', () => {
  expect(freeName('stream.mp4', ['stream.mp4'])).toBe('stream-2.mp4')
  expect(freeName('stream.mp4', ['stream.mp4', 'stream-2.mp4'])).toBe('stream-3.mp4')
  expect(freeName('notes', ['notes'])).toBe('notes-2')
})

test('freeName treats names that differ only in case as taken, like the Mac disk does', () => {
  expect(freeName('stream.mp4', ['Stream.MP4'])).toBe('stream-2.mp4')
})

test('a video that is already H.264 with AAC or no sound is only rewrapped, anything else is re-encoded', () => {
  expect(videoPlan({ video: 'h264', audio: 'aac' })).toBe('remux')
  expect(videoPlan({ video: 'h264', audio: null })).toBe('remux')
  expect(videoPlan({ video: 'hevc', audio: 'aac' })).toBe('transcode')
  expect(videoPlan({ video: 'prores', audio: 'pcm_s16le' })).toBe('transcode')
  expect(videoPlan({ video: 'h264', audio: 'opus' })).toBe('transcode')
})

test('the optimized mp4 starts playing at once and keeps only the first picture and sound', () => {
  const remux = optimizeArgs('/in.mov', '/out.mp4', 'remux').join(' ')
  expect(remux).toBe('-y -i /in.mov -map 0:v:0 -map 0:a:0? -c copy -movflags +faststart /out.mp4')
  const encode = optimizeArgs('/in.mov', '/out.mp4', 'transcode').join(' ')
  expect(encode).toContain('-c:v libx264 -crf 20 -preset veryfast -pix_fmt yuv420p')
  expect(encode).toContain('-c:a aac -b:a 160k -ar 48000')
  expect(encode).toContain('-movflags +faststart /out.mp4')
})
