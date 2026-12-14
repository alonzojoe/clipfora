import { expect, test } from 'vitest'
import { inView } from '../renderer/src/lib/inView'

const captions = Array.from({ length: 3000 }, (_, i) => ({ start: i * 2, end: i * 2 + 2 }))

test('only what is on screen is drawn, the ones cut by its edges included', () => {
  expect(inView(captions, 101, 105, 0.1).map((c) => c.start)).toEqual([100, 102, 104])
  expect(inView(captions, 9000, 9100, 0.1)).toEqual([])
})

test('zoomed out, items on top of each other are drawn once', () => {
  expect(inView(captions, 0, 6000, 20)).toHaveLength(300)
})
