import { expect, test } from 'vitest'
import { keepProgress, leftText, markPosted, readKit, submitLeft, tickItem } from './postKit'

const kit = `Platforms: TikTok, Instagram Reels
Length: 34 s (brief: 20 to 60 s)

Caption:
I posted less and my views doubled. #ad @brand #tag

Checklist:
- [x] disclosure on screen for 3 s and in the caption
- [ ] post from a linked account and submit the link within 30 minutes
`

test('a post kit reads as its platforms, length and caption', () => {
  expect(readKit(kit)).toMatchObject({
    platforms: 'TikTok, Instagram Reels',
    length: '34 s (brief: 20 to 60 s)',
    caption: 'I posted less and my views doubled. #ad @brand #tag'
  })
})

test('a caption over several lines keeps its line breaks, and stops at the checklist', () => {
  const two = 'Caption:\nFirst line.\n\nSecond line #ad\n\nChecklist:\n- [ ] one\n'
  expect(readKit(two)?.caption).toBe('First line.\n\nSecond line #ad')
})

test('the checklist reads as items, ticked or not, in their order', () => {
  expect(readKit(kit)?.checklist).toEqual([
    { done: true, text: 'disclosure on screen for 3 s and in the caption' },
    { done: false, text: 'post from a linked account and submit the link within 30 minutes' }
  ])
})

test('the time it was posted is read back, and a kit not yet posted has none', () => {
  expect(readKit(kit)?.postedAt).toBeNull()
  expect(readKit(`Posted: 2026-12-24T10:00:00.000Z\n${kit}`)?.postedAt).toBe(
    Date.parse('2026-12-24T10:00:00.000Z')
  )
  expect(readKit(`Posted: someday\n${kit}`)?.postedAt).toBeNull()
})

test('a file with no caption and no checklist is not a post kit', () => {
  expect(readKit('')).toBeNull()
  expect(readKit('Some notes the agent left\n')).toBeNull()
})

const POST = 'post from a linked account and submit the link within 30 minutes'
const DISCLOSE = 'disclosure on screen for 3 s and in the caption'

test('ticking an item rewrites only its own box', () => {
  const ticked = tickItem(kit, POST, true)
  expect(readKit(ticked)?.checklist.map((i) => i.done)).toEqual([true, true])
  expect(ticked.replace('- [x] post from', '- [ ] post from')).toBe(kit)
  expect(readKit(tickItem(kit, DISCLOSE, false))?.checklist[0].done).toBe(false)
  // an item that is not there changes nothing
  expect(tickItem(kit, 'gone', true)).toBe(kit)
})

test('a tick finds its item by its words, even after the agent moved it', () => {
  const moved = kit.replace('Checklist:\n', 'Checklist:\n- [ ] a new first item\n')
  expect(readKit(tickItem(moved, POST, true))?.checklist.map((i) => i.done)).toEqual([
    false,
    true,
    true
  ])
})

test('posting saves the time on its own line at the top, once', () => {
  const at = Date.parse('2026-12-24T10:00:00.000Z')
  const posted = markPosted(kit, at)
  expect(posted).toBe(`Posted: 2026-12-24T10:00:00.000Z\n${kit}`)
  expect(readKit(posted)?.postedAt).toBe(at)
  expect(markPosted(posted, at + 60_000)).toBe(`Posted: 2026-12-24T10:01:00.000Z\n${kit}`)
})

test('the submit window counts down 30 minutes from posting, and never below zero', () => {
  const at = Date.parse('2026-12-24T10:00:00.000Z')
  expect(submitLeft(null, at)).toBeNull()
  expect(submitLeft(at, at)).toBe(30 * 60_000)
  expect(submitLeft(at, at + 15 * 60_000)).toBe(15 * 60_000)
  expect(submitLeft(at, at + 30 * 60_000)).toBe(0)
  expect(submitLeft(at, at + 90 * 60_000)).toBe(0)
})

test('the time left reads as minutes and seconds, rounded up', () => {
  expect(leftText(30 * 60_000)).toBe('30:00')
  expect(leftText(4 * 60_000 + 1)).toBe('4:01')
  expect(leftText(59_400)).toBe('1:00')
  expect(leftText(0)).toBe('0:00')
})

test('a kit saved with Windows line endings ticks and posts the same', () => {
  const crlf = kit.replace(/\n/g, '\r\n')
  expect(readKit(tickItem(crlf, POST, true))?.checklist.map((i) => i.done)).toEqual([true, true])
  const at = Date.parse('2026-12-24T10:00:00.000Z')
  const twice = markPosted(markPosted(crlf, at), at + 60_000)
  expect(twice.match(/^Posted:/gm)).toHaveLength(1)
  expect(readKit(twice)?.postedAt).toBe(at + 60_000)
})

test('posting again replaces a posted line even when it is the last line', () => {
  const at = Date.parse('2026-12-24T10:00:00.000Z')
  const last = `${kit}Posted: 2026-12-24T09:00:00.000Z`
  const again = markPosted(last, at)
  expect(again.match(/^Posted:/gm)).toHaveLength(1)
  expect(readKit(again)?.postedAt).toBe(at)
})

test('a fresh kit keeps the ticks and posted time of the kit it replaces', () => {
  const at = Date.parse('2026-12-24T10:00:00.000Z')
  const old = markPosted(tickItem(kit, POST, true), at)
  const fresh = kit.replace('views doubled.', 'views doubled again.')
  const kept = readKit(keepProgress(fresh, old))
  expect(kept?.caption).toContain('again')
  expect(kept?.checklist.map((i) => i.done)).toEqual([true, true])
  expect(kept?.postedAt).toBe(at)
  // nothing to keep from a kit that was never ticked or posted
  expect(keepProgress(fresh, kit)).toBe(fresh)
})
