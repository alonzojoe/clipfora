import { expect, test } from 'vitest'
import { claudeMeter, resetText, toneOf } from './usage'

const now = Date.UTC(2026, 11, 1, 12)

test('toneOf turns amber under 25% left and red under 10%', () => {
  expect(toneOf(80)).toBe('ok')
  expect(toneOf(20)).toBe('low')
  expect(toneOf(5)).toBe('out')
})

test('the meter follows the window closest to its limit', () => {
  const m = claudeMeter(
    { session: { usedPct: 4, resetsAt: null }, week: { usedPct: 80, resetsAt: null }, at: 0 },
    now
  )
  expect(m.leftPct).toBe(20)
  expect(m.tone).toBe('low')
  expect(m.lines.slice(1)).toEqual(['5-hour session: 96% left', 'This week: 20% left'])
})

test('no reading shows an empty meter', () => {
  expect(claudeMeter(null).leftPct).toBeNull()
  expect(claudeMeter({ session: null, week: null, at: 0 }).leftPct).toBeNull()
})

test('resetText reads like a person would say it', () => {
  expect(resetText(null)).toBe('')
  expect(resetText(now / 1000 + 56 * 60, now)).toBe('resets in 56 min')
  expect(resetText(now / 1000 + 190 * 60, now)).toBe('resets in 3 h 10 min')
  expect(resetText(now / 1000 + 120 * 60, now)).toBe('resets in 2 h')
  expect(resetText(now / 1000 + 2 * 86400, now)).toMatch(/^resets [A-Z][a-z]{2} \d+:\d\d [AP]M$/)
  expect(resetText(now / 1000 + 30 * 86400, now)).toMatch(/^resets [A-Z][a-z]{2} \d+$/)
})
