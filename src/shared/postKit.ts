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
const ITEM = /^\s*[-*] \[( |x|X)\]\s+(.*)$/

const HEADER = /^(Platforms|Length|Caption|Checklist|Posted):\s*(.*)$/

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
