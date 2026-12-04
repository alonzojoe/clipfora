/** A pasted video link, cleaned up: http or https only. Anything else (a file path, an option, plain text) is null. */
export function videoLink(input: unknown): string | null {
  if (typeof input !== 'string') return null
  try {
    const url = new URL(input.trim())
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

/** The percentage in a yt-dlp progress line such as "[download]  45.3% of 10.00MiB at 1.2MiB/s", else null. */
export function progressOf(line: string): number | null {
  const m = /^\[download\]\s+(\d+(?:\.\d+)?)%/.exec(line.trim())
  return m ? Math.min(100, Number(m[1])) : null
}

/** The reason in yt-dlp's error output: its last "ERROR:" line without the prefix, else the last line. */
export function errorOf(stderr: string): string {
  const lines = stderr
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const error = lines.findLast((l) => l.startsWith('ERROR:'))
  return (error ?? lines.at(-1) ?? '').replace(/^ERROR:\s*/, '').slice(0, 300)
}

const DRIVE = /^https?:\/\/(drive|docs)\.google\.com\//

/**
 * Why a download failed, for the user. Google Drive answers 403 or 404 for a file or folder that is not shared
 * publicly, which yt-dlp reports as a bare HTTP error, so that case says how to fix it.
 */
export function downloadError(link: string, stderr: string): string {
  const reason = errorOf(stderr)
  if (DRIVE.test(link) && /HTTP Error 40[34]|sign in|login|private/i.test(reason)) {
    return 'This Google Drive file is not public. In Drive, share it as Anyone with the link, then paste the link again.'
  }
  return reason
}
