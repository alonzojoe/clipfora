/** A clip's post kit, as the clipping agent writes it in `<clip>.post.txt`. */
export type PostKit = {
  platforms: string
  length: string
  /** what to paste under the post, tags and disclosure included */
  caption: string
}

const HEADER = /^(Platforms|Length|Caption|Checklist|Posted):\s*(.*)$/

/** The post kit in a `.post.txt` file's text. */
export function readKit(text: string): PostKit {
  const kit: PostKit = { platforms: '', length: '', caption: '' }
  let section = ''
  const caption: string[] = []
  for (const line of text.split(/\r?\n/)) {
    const head = HEADER.exec(line)
    if (head) {
      section = head[1]
      if (section === 'Platforms') kit.platforms = head[2].trim()
      if (section === 'Length') kit.length = head[2].trim()
      if (section === 'Caption' && head[2].trim()) caption.push(head[2])
      continue
    }
    if (section === 'Caption') caption.push(line)
  }
  kit.caption = caption.join('\n').trim()
  return kit
}
