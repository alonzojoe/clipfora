import type { ClaudeUsage, RunCost, UsageWindow } from '../../shared/types'

/** Claude Code's `rate_limit_event` stream-json line (only what the app reads). */
type Window = { utilization?: number; resetsAt?: number }
export type RateLimitEvent = {
  type: 'rate_limit_event'
  rate_limit_info?: Window & {
    rateLimitType?: string
    unifiedWindows?: Record<string, Window | undefined>
  }
}

const win = (w: Window | undefined): UsageWindow | null =>
  w && typeof w.utilization === 'number'
    ? {
        usedPct: Math.max(0, Math.min(100, w.utilization * 100)),
        resetsAt: typeof w.resetsAt === 'number' ? w.resetsAt : null
      }
    : null

/**
 * Plan usage from one rate_limit_event, merged over what the app saw before (an event may carry only one window).
 * Returns null when the event has no numbers (API-key logins have no plan windows).
 */
export function claudeFromEvent(
  e: RateLimitEvent,
  prev: ClaudeUsage | null,
  at = Date.now()
): ClaudeUsage | null {
  const info = e.rate_limit_info
  if (!info) return null
  const all = info.unifiedWindows ?? (info.rateLimitType ? { [info.rateLimitType]: info } : {})
  const session = win(all.five_hour)
  const week = win(all.seven_day)
  if (!session && !week) return null
  return { session: session ?? prev?.session ?? null, week: week ?? prev?.week ?? null, at }
}

/** A window whose reset time has passed starts again from 0%. */
export function fresh(w: UsageWindow | null, now = Date.now()): UsageWindow | null {
  if (!w) return null
  return w.resetsAt && w.resetsAt * 1000 <= now ? { usedPct: 0, resetsAt: null } : w
}

/** The rise in one window between two readings, or null when it reset in between. */
const rise = (a: UsageWindow | null, b: UsageWindow | null): number | null =>
  a && b && a.resetsAt === b.resetsAt ? Math.max(0, b.usedPct - a.usedPct) : null

/** What a run used, from the readings just before and just after it. */
export function runCost(before: ClaudeUsage | null, after: ClaudeUsage | null): RunCost | null {
  if (!before || !after) return null
  return { session: rise(before.session, after.session), week: rise(before.week, after.week) }
}

/** Average of the numbers in a list, or null when there are none or they average to nothing measurable. */
const average = (xs: (number | null)[]): number | null => {
  const ns = xs.filter((x): x is number => x !== null)
  const avg = ns.length > 0 ? ns.reduce((a, b) => a + b, 0) / ns.length : 0
  return avg > 0 ? avg : null
}

/**
 * About how many more runs fit in what is left of each window, at the average cost of the last 10 runs. The plans
 * report whole percents, so one cheap run can read as 0 and the average needs a few runs to settle.
 */
export function runsLeft(
  usage: ClaudeUsage | null,
  costs: RunCost[]
): { session: number | null; week: number | null; runs: number } {
  const recent = costs.slice(-10)
  const fit = (w: UsageWindow | null, avg: number | null): number | null =>
    w && avg ? Math.floor((100 - w.usedPct) / avg) : null
  return {
    session: fit(usage?.session ?? null, average(recent.map((c) => c.session))),
    week: fit(usage?.week ?? null, average(recent.map((c) => c.week))),
    runs: recent.length
  }
}
