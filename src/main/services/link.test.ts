import { expect, test } from 'vitest'
import { errorOf, progressOf, videoLink } from './link'

test('videoLink keeps web links and refuses everything else', () => {
  expect(videoLink('  https://youtu.be/abc123  ')).toBe('https://youtu.be/abc123')
  expect(videoLink('http://example.com/a.mp4')).toBe('http://example.com/a.mp4')
  expect(videoLink('file:///etc/passwd')).toBeNull()
  expect(videoLink('--exec rm')).toBeNull()
  expect(videoLink('not a link')).toBeNull()
  expect(videoLink(42)).toBeNull()
})

test('progressOf reads the percentage of a download line', () => {
  expect(progressOf('[download]  45.3% of   10.00MiB at    1.20MiB/s ETA 00:05')).toBe(45.3)
  expect(progressOf('[download] 100% of 10.00MiB in 00:08')).toBe(100)
  expect(progressOf('[Merger] Merging formats into "a.mp4"')).toBeNull()
})

test('errorOf picks the last error line', () => {
  expect(errorOf('WARNING: slow\nERROR: [youtube] abc: Video unavailable\n')).toBe(
    '[youtube] abc: Video unavailable'
  )
  expect(errorOf('zsh: command not found: yt-dlp\n')).toBe('zsh: command not found: yt-dlp')
  expect(errorOf('')).toBe('')
})
