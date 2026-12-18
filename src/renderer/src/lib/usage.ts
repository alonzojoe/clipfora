import type { ClaudeUsage, Credits, UsageWindow } from '../../../shared/types'

export type Tone = 'ok' | 'low' | 'out'
/** What the meter draws: how much is LEFT (0 to 100) and the lines of its tooltip. */
export type Meter = { leftPct: number | null; tone: Tone; lines: string[] }

/** Plenty left, under 25%, under 10%. */
export const toneOf = (leftPct: number): Tone =>
  leftPct < 10 ? 'out' : leftPct < 25 ? 'low' : 'ok'

/** "resets in 40 min" or "resets in 3 h 10 min" soon, "resets Mon 9:00 AM" this week, "resets Dec 3" later. */
export function resetText(unix: number | null, now = Date.now()): string {
  if (!unix) return ''
  const d = new Date(unix * 1000)
  const mins = Math.max(1, Math.round((d.getTime() - now) / 60_000))
  if (mins < 60) return `resets in ${mins} min`
  if (mins < 12 * 60)
    return `resets in ${Math.floor(mins / 60)} h${mins % 60 ? ` ${mins % 60} min` : ''}`
  if (mins < 6 * 24 * 60)
    return `resets ${d.toLocaleDateString('en-US', { weekday: 'short' })} ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
  return `resets ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
}

const count = (n: number): string => n.toLocaleString('en-US')

/** ElevenLabs credits: what is left of the month. One credit speaks about one character. */
export function creditsMeter(c: Credits | null, now = Date.now()): Meter {
  const head = 'ElevenLabs credits'
  if (!c) return { leftPct: null, tone: 'ok', lines: [head, 'Not checked yet'] }
  if (!c.ok) return { leftPct: null, tone: 'ok', lines: [head, c.reason] }
  const left = Math.max(0, c.limit - c.used)
  const leftPct = (left / c.limit) * 100
  return {
    leftPct,
    tone: toneOf(leftPct),
    lines: [
      c.plan ? `${head} · ${c.plan.replace(/_/g, ' ')} plan` : head,
      `${count(left)} of ${count(c.limit)} left (${Math.round(leftPct)}%)`,
      [resetText(c.resetsAt, now), `about ${count(left)} characters of voiceover`]
        .filter(Boolean)
        .join(' · ')
    ]
  }
}

const windowLine = (label: string, w: UsageWindow | null, now: number): string | null =>
  w
    ? `${label}: ${Math.round(100 - w.usedPct)}% left${w.resetsAt ? ` · ${resetText(w.resetsAt, now)}` : ''}`
    : null

/** The meter follows whichever window is closer to running out, since that is the one that stops the agent. */
/** "About 25 more agent requests this session, 65 this week", or null while no runs have been measured. */
function leftLine(left: RunsLeft | null): string | null {
  if (!left || left.runs === 0) return null
  // plans report whole percents: runs that each used less read as 0 and give no estimate yet
  if (left.session === null && left.week === null) return 'Agent requests so far used under 1% each'
  const requests = (n: number): string => `${n} more agent ${n === 1 ? 'request' : 'requests'}`
  if (left.session === null) return `About ${requests(left.week ?? 0)} this week`
  return `About ${requests(left.session)} this session${left.week === null ? '' : `, ${left.week} this week`}`
}

/** About how many more agent requests fit in each window, and how many runs that was measured from. */
export type RunsLeft = { session: number | null; week: number | null; runs: number }

export function claudeMeter(
  u: ClaudeUsage | null,
  now = Date.now(),
  left: RunsLeft | null = null
): Meter {
  const head = 'Claude plan limits'
  if (!u || (!u.session && !u.week)) {
    return {
      leftPct: null,
      tone: 'ok',
      lines: [head, 'No reading yet. Needs a Claude Pro or Max login.']
    }
  }
  const leftPct = 100 - Math.max(u.session?.usedPct ?? 0, u.week?.usedPct ?? 0)
  return {
    leftPct,
    tone: toneOf(leftPct),
    lines: [
      head,
      windowLine('5-hour session', u.session, now),
      windowLine('This week', u.week, now),
      leftLine(left)
    ].filter((l): l is string => !!l)
  }
}
