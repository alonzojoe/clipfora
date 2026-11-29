import { expect, test } from 'vitest'
import { snap } from './snap'

test('snap moves onto the nearest point within the tolerance', () => {
  expect(snap(4.38, [0, 4.44, 6.36], 0.1)).toBe(4.44)
  expect(snap(6.3, [4.44, 6.36, 6.4], 0.2)).toBe(6.36)
})

test('snap leaves the time alone when nothing is close enough', () => {
  expect(snap(5, [4.44, 6.36], 0.1)).toBe(5)
  expect(snap(5, [], 1)).toBe(5)
})
