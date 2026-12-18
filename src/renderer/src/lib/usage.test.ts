import { expect, test } from 'vitest'
import { claudeMeter, creditsMeter, resetText, toneOf } from './usage'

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

test('the meter says about how many more agent requests fit, once runs have been measured', () => {
  const u = {
    session: { usedPct: 25, resetsAt: null },
    week: { usedPct: 35, resetsAt: null },
    at: 0
  }
  expect(claudeMeter(u, now, { session: 25, week: 65, runs: 4 }).lines.at(-1)).toBe(
    'About 25 more agent requests this session, 65 this week'
  )
  expect(claudeMeter(u, now, { session: 1, week: null, runs: 4 }).lines.at(-1)).toBe(
    'About 1 more agent request this session'
  )
  expect(claudeMeter(u, now, { session: null, week: null, runs: 0 }).lines.at(-1)).toBe(
    'This week: 65% left'
  )
  // runs measured, but each too cheap to show in whole percents
  expect(claudeMeter(u, now, { session: null, week: null, runs: 3 }).lines.at(-1)).toBe(
    'Agent requests so far used under 1% each'
  )
})

test('the credits meter shows what is left of the month, its plan and reset', () => {
  const m = creditsMeter(
    {
      ok: true,
      used: 7500,
      limit: 10000,
      resetsAt: now / 1000 + 9 * 86400,
      plan: 'creator',
      at: 0
    },
    now
  )
  expect(m.leftPct).toBe(25)
  expect(m.tone).toBe('ok')
  expect(m.lines).toEqual([
    'ElevenLabs credits · creator plan',
    '2,500 of 10,000 left (25%)',
    'resets Dec 10 · about 2,500 characters of voiceover'
  ])
})

test('the credits meter is empty with the reason when there is no reading, and never below zero', () => {
  expect(creditsMeter(null).lines).toEqual(['ElevenLabs credits', 'Not checked yet'])
  const off = creditsMeter({ ok: false, reason: 'Add ELEVENLABS_API_KEY to .env', at: 0 })
  expect(off.leftPct).toBeNull()
  expect(off.lines[1]).toBe('Add ELEVENLABS_API_KEY to .env')
  expect(
    creditsMeter({ ok: true, used: 12000, limit: 10000, resetsAt: null, plan: '', at: 0 }).tone
  ).toBe('out')
})
