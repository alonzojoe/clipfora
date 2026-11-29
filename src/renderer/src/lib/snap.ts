/** `t` moved onto the nearest of `points` when one is within `tolerance` seconds, else `t` unchanged. */
export function snap(t: number, points: number[], tolerance: number): number {
  let best = t
  let gap = tolerance
  for (const p of points) {
    const d = Math.abs(p - t)
    if (d <= gap) {
      gap = d
      best = p
    }
  }
  return best
}
