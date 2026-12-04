import { expect, test } from 'vitest'
import { downloadError, errorOf, progressOf, videoLink } from './link'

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

test('a Google Drive file that is not shared publicly gets a message that says how to fix it', () => {
  const missing =
    'ERROR: [GoogleDrive] 1AAA: Unable to download JSON metadata: HTTP Error 404: Not Found\n'
  const drive = 'https://drive.google.com/file/d/1AAA/view'
  expect(downloadError(drive, missing)).toBe(
    'This Google Drive file is not public. In Drive, share it as Anyone with the link, then paste the link again.'
  )
  expect(
    downloadError('https://drive.google.com/drive/folders/1BBB', 'ERROR: HTTP Error 403: Forbidden')
  ).toContain('not public')
})

test('other download errors keep yt-dlp own reason', () => {
  expect(downloadError('https://youtu.be/abc', 'ERROR: [youtube] abc: Video unavailable\n')).toBe(
    '[youtube] abc: Video unavailable'
  )
  expect(
    downloadError('https://drive.google.com/file/d/1AAA/view', 'ERROR: Unable to connect\n')
  ).toBe('Unable to connect')
})
