import { describe, expect, it } from 'vitest'
import { ZOOM, zoomRange } from './zoom'

describe('zoomRange', () => {
  it('keeps vfx Studio range for a short file', () => {
    expect(zoomRange(30, 900)).toEqual([ZOOM.min, ZOOM.max])
  })
  it('zooms out to the whole file when it is long', () => {
    expect(zoomRange(3600, 900)).toEqual([0.25, ZOOM.max])
  })
  it('keeps the default range with no file', () => {
    expect(zoomRange(0, 900)).toEqual([ZOOM.min, ZOOM.max])
  })
})
