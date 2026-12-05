/** Timeline zoom in pixels per second, as in vfx Studio: 8 to 240, opening at 48, each button press a 1.25 step. */
export const ZOOM = { min: 8, max: 240, start: 48, step: 1.25 }

/** How far the timeline zooms for a file: zooming out also reaches the whole file in the lane when 8 px a second is too wide. */
export const zoomRange = (duration: number, lane: number): [number, number] => [
  duration > 0 ? Math.min(ZOOM.min, lane / duration) : ZOOM.min,
  ZOOM.max
]
