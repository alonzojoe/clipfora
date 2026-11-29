/** One caption line with its time in the file, in seconds. */
export type Caption = { start: number; end: number; text: string }

const TIME = /(\d+):(\d{2}):(\d{2})[,.](\d{3})/
const seconds = (m: RegExpExecArray): number =>
  Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000

/**
 * SRT text → captions, in file order. Blocks without a valid "start --> end" line or without text are skipped,
 * so a file whisper is still writing parses as far as it goes.
 */
export function parseSrt(text: string): Caption[] {
  return text
    .replace(/\r/g, '')
    .split(/\n\s*\n/)
    .flatMap((block) => {
      const lines = block.trim().split('\n')
      const at = lines.findIndex((l) => l.includes('-->'))
      if (at < 0) return []
      const [from, to] = lines[at].split('-->')
      const a = TIME.exec(from)
      const b = TIME.exec(to ?? '')
      const words = lines
        .slice(at + 1)
        .join(' ')
        .trim()
      if (!a || !b || !words) return []
      const start = seconds(a)
      const end = seconds(b)
      return end > start ? [{ start, end, text: words }] : []
    })
}
