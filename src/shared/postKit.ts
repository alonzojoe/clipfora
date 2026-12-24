/** A clip's post kit, as the clipping agent writes it in `<clip>.post.txt`. */
export type PostKit = {
  platforms: string
  length: string
  /** what to paste under the post, tags and disclosure included */
  caption: string
  /** the brief's requirements, ticked when the clip meets them */
  checklist: { done: boolean; text: string }[]
  /** when the user posted it, in ms, or null before that */
  postedAt: number | null
}

/** A checklist line: `- [x] what` or `- [ ] what`. */
const ITEM = /^\s*[-*] \[( |x|X)\]\s+(.*?)\s*$/

// the trailing \s* also takes the \r of a Windows line ending
const HEADER = /^(Platforms|Length|Caption|Checklist|Posted):\s*(.*?)\s*$/

/** The post kit in a `.post.txt` file's text, or null when it holds no caption and no checklist. */
export function readKit(text: string): PostKit | null {
  const kit: PostKit = { platforms: '', length: '', caption: '', checklist: [], postedAt: null }
  let section = ''
  const caption: string[] = []
  for (const line of text.split(/\r?\n/)) {
    const head = HEADER.exec(line)
    if (head) {
      section = head[1]
      if (section === 'Platforms') kit.platforms = head[2].trim()
      if (section === 'Length') kit.length = head[2].trim()
      if (section === 'Posted') kit.postedAt = Date.parse(head[2]) || null
      if (section === 'Caption' && head[2].trim()) caption.push(head[2])
      continue
    }
    if (section === 'Caption') caption.push(line)
    const item = section === 'Checklist' && ITEM.exec(line)
    if (item) kit.checklist.push({ done: item[1] !== ' ', text: item[2].trim() })
  }
  kit.caption = caption.join('\n').trim()
  return kit.caption || kit.checklist.length > 0 ? kit : null
}

/**
 * The kit's text with the checklist item that reads `item` ticked or not; unchanged when there is none. The words,
 * not the place, find it, since the agent may rewrite the kit while it is open.
 */
export function tickItem(text: string, item: string, done: boolean): string {
  let found = false
  let section = ''
  return text
    .split('\n')
    .map((line) => {
      section = HEADER.exec(line)?.[1] ?? section
      if (found || section !== 'Checklist' || ITEM.exec(line)?.[2] !== item) return line
      found = true
      return line.replace(/\[( |x|X)\]/, done ? '[x]' : '[ ]')
    })
    .join('\n')
}

/** The kit's text with `Posted:` and the time `at` as its first line, replacing an earlier one. */
export const markPosted = (text: string, at: number): string =>
  `Posted: ${new Date(at).toISOString()}\n${text.replace(/^Posted:.*(?:\r?\n|$)/gm, '')}`

/** How long after posting Content Rewards takes a clip's link. */
export const SUBMIT_MS = 30 * 60_000

/** The time left in the submit window, in ms: null before posting, 0 once it is over. */
export const submitLeft = (postedAt: number | null, now = Date.now()): number | null =>
  postedAt === null ? null : Math.max(0, postedAt + SUBMIT_MS - now)

/** 1 790 000 ms as "29:50": a second still running counts as a whole one, so 0:00 means over. */
export function leftText(ms: number): string {
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** `fresh` with the ticks and posted time the user saved in `old`, the kit it replaces. */
export function keepProgress(fresh: string, old: string): string {
  const was = readKit(old)
  if (!was) return fresh
  let text = fresh
  for (const item of was.checklist) if (item.done) text = tickItem(text, item.text, true)
  return was.postedAt === null ? text : markPosted(text, was.postedAt)
}
