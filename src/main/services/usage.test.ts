import { expect, test } from 'vitest'
import type { ClaudeUsage } from '../../shared/types'
import { claudeFromEvent, fresh, runCost, runsLeft } from './usage'

// the shape `claude -p --output-format stream-json --verbose` prints
const event = {
  type: 'rate_limit_event' as const,
  rate_limit_info: {
    rateLimitType: 'five_hour',
    resetsAt: 1796153400,
    unifiedWindows: {
      five_hour: { utilization: 0.06, resetsAt: 1796153400 },
      seven_day: { utilization: 0.33, resetsAt: 1796349600 }
    }
  }
}

test('claudeFromEvent reads both windows', () => {
  const c = claudeFromEvent(event, null, 5)
  expect(Math.round(c?.session?.usedPct ?? -1)).toBe(6)
  expect(Math.round(c?.week?.usedPct ?? -1)).toBe(33)
  expect(c?.week?.resetsAt).toBe(1796349600)
  expect(c?.at).toBe(5)
})

test('an event with one window keeps the other from before', () => {
  const before = claudeFromEvent(event, null, 5)
  const only = claudeFromEvent(
    {
      type: 'rate_limit_event',
      rate_limit_info: { rateLimitType: 'five_hour', utilization: 0.5, resetsAt: 9 }
    },
    before,
    6
  )
  expect(only?.session?.usedPct).toBe(50)
  expect(Math.round(only?.week?.usedPct ?? -1)).toBe(33)
})

test('an event without numbers gives nothing to show', () => {
  expect(
    claudeFromEvent(
      { type: 'rate_limit_event', rate_limit_info: { rateLimitType: 'five_hour' } },
      null
    )
  ).toBeNull()
  expect(claudeFromEvent({ type: 'rate_limit_event' }, null)).toBeNull()
})

test('a window past its reset starts again from zero', () => {
  expect(fresh({ usedPct: 80, resetsAt: 10 }, 11_000)).toEqual({ usedPct: 0, resetsAt: null })
  expect(fresh({ usedPct: 80, resetsAt: 10 }, 9_000)).toEqual({ usedPct: 80, resetsAt: 10 })
  expect(fresh(null)).toBeNull()
})

const reading = (session: number, week: number, resets = { s: 100, w: 900 }): ClaudeUsage => ({
  session: { usedPct: session, resetsAt: resets.s },
  week: { usedPct: week, resetsAt: resets.w },
  at: 0
})

test('a run costs the rise in each window between the readings around it', () => {
  expect(runCost(reading(25, 35), reading(28, 36))).toEqual({ session: 3, week: 1 })
  expect(runCost(reading(25, 35), reading(25, 35))).toEqual({ session: 0, week: 0 })
})

test('a window that reset during the run is not counted', () => {
  expect(runCost(reading(90, 35), reading(2, 36, { s: 200, w: 900 }))).toEqual({
    session: null,
    week: 1
  })
  expect(runCost(reading(25, 35), reading(26, 1, { s: 100, w: 1800 }))).toEqual({
    session: 1,
    week: null
  })
})

test('without both readings there is no cost', () => {
  expect(runCost(null, reading(28, 36))).toBeNull()
  expect(runCost(reading(25, 35), null)).toBeNull()
})

test('runs left divides what is left of each window by the average cost, the tighter window wins', () => {
  // 75% of the session left at 3% a run = 25; 65% of the week at 1% a run = 65
  expect(
    runsLeft(reading(25, 35), [
      { session: 2, week: 1 },
      { session: 4, week: 1 }
    ])
  ).toEqual({ session: 25, week: 65, runs: 2 })
})

test('runs left is unknown without measured runs, or when they cost too little to measure', () => {
  expect(runsLeft(reading(25, 35), [])).toEqual({ session: null, week: null, runs: 0 })
  expect(runsLeft(reading(25, 35), [{ session: 0, week: 0 }])).toEqual({
    session: null,
    week: null,
    runs: 1
  })
  expect(runsLeft(null, [{ session: 2, week: 1 }])).toEqual({ session: null, week: null, runs: 1 })
})
