/**
 * The items between `from` and `to` seconds, for a track that draws only what is on screen. Items closer together than
 * `gap` would sit on top of each other zoomed out, so only the first of them is kept.
 */
export function inView<T extends { start: number; end: number }>(
  items: T[],
  from: number,
  to: number,
  gap: number
): T[] {
  const out: T[] = []
  let last = -Infinity
  for (const item of items) {
    if (item.end < from || item.start > to || item.start - last < gap) continue
    out.push(item)
    last = item.start
  }
  return out
}
