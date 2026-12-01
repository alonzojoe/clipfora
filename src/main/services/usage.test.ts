import { expect, test } from 'vitest'
import { claudeFromEvent, fresh } from './usage'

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
