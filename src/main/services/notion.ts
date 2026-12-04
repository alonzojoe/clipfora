/** One run of rich text: its words, then marks such as ['b'], ['a', url], ['p', pageId] or ['lm', { href, title }]. */
type Mark = [string, unknown?]
type Segment = [string, Mark[]?]
type Block = {
  type?: string
  properties?: Record<string, Segment[]>
  content?: string[]
  format?: { table_block_column_order?: string[] }
}

const HOSTS = /(^|\.)notion\.(so|site)$|^app\.notion\.com$/

/** The page id in a public Notion link, as a dashed uuid; null for anything that is not a Notion page link. */
export function notionPageId(link: unknown): string | null {
  if (typeof link !== 'string') return null
  let url: URL
  try {
    url = new URL(link)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || !HOSTS.test(url.hostname)) return null
  // the id is the last 32 hex digits of the path, with or without dashes, after the page's title
  const hex = /[0-9a-f]{32}$/i.exec(url.pathname.replaceAll('-', ''))?.[0]?.toLowerCase()
  if (!hex) return null
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** A block from loadPageChunk's recordMap, which wraps it in `value` once or twice. */
function blockOf(blocks: Record<string, unknown>, id: string): Block | null {
  const outer = (blocks[id] as { value?: Block & { value?: Block } } | undefined)?.value
  return outer?.value ?? outer ?? null
}

/** Rich text as plain words; a link keeps its address so Google Drive and example links reach the brief. */
function words(segments: Segment[] | undefined): string {
  return (segments ?? [])
    .map(([text, marks]) => {
      // ‣ is a mention of another Notion page (a clip example, a tutorial): its link is what the brief needs
      const mark = (name: string): unknown => marks?.find((m) => m[0] === name)?.[1]
      const page = mark('p')
      if (typeof page === 'string') return `https://www.notion.so/${page.replaceAll('-', '')}`
      // a link mention: a pasted link Notion shows as a card, such as an example YouTube Short
      const card = mark('lm') as { href?: unknown; title?: unknown } | undefined
      if (typeof card?.href === 'string')
        return typeof card.title === 'string' ? `${card.title} (${card.href})` : card.href
      const link = mark('a')
      return typeof link === 'string' && link !== text.trim() ? `${text} (${link})` : text
    })
    .join('')
    .trim()
}

const PREFIX: Record<string, string> = {
  header: '# ',
  sub_header: '## ',
  sub_sub_header: '### ',
  bulleted_list: '- ',
  quote: '> '
}
/** Blocks whose children sit under them as a nested list. */
const NESTS = new Set(['bulleted_list', 'numbered_list', 'to_do', 'toggle'])
/** Blocks with nothing a brief can use. */
const SKIP = new Set(['image', 'video', 'file', 'pdf', 'audio', 'divider', 'embed'])

/** A public Notion page as a plain-text brief: headings, lists, tables and links, images left out. */
export function notionText(blocks: Record<string, unknown>, pageId: string): string {
  const lines: string[] = []
  const walk = (ids: string[], indent: string): void => {
    let number = 0
    for (const id of ids) {
      const b = blockOf(blocks, id)
      if (!b?.type || SKIP.has(b.type)) continue
      number = b.type === 'numbered_list' ? number + 1 : 0
      const title = words(b.properties?.title)
      if (b.type === 'table') {
        const order = b.format?.table_block_column_order ?? []
        for (const row of b.content ?? []) {
          const cells = order.map((col) => words(blockOf(blocks, row)?.properties?.[col]))
          if (cells.some(Boolean)) lines.push(indent + cells.join(' | '))
        }
        continue
      }
      if (b.type === 'bookmark') {
        const link = words(b.properties?.link)
        if (link) lines.push(indent + (title ? `${title} (${link})` : link))
        continue
      }
      if (title) {
        const prefix =
          b.type === 'numbered_list'
            ? `${number}. `
            : b.type === 'to_do'
              ? b.properties?.checked?.[0]?.[0] === 'Yes'
                ? '- [x] '
                : '- [ ] '
              : (PREFIX[b.type] ?? '')
        lines.push(indent + prefix + title)
      }
      walk(b.content ?? [], NESTS.has(b.type) ? `${indent}  ` : indent)
    }
  }
  const page = blockOf(blocks, pageId)
  if (!page) return ''
  const title = words(page.properties?.title)
  if (title) lines.push(`# ${title}`, '')
  walk(page.content ?? [], '')
  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

// Notion refuses requests with Node's own user agent (403), so this sends a plain browser one with no user details
const HEADERS = {
  'Content-Type': 'application/json',
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Clipfora'
}

const post = (request: typeof fetch, body: string): Promise<Response> =>
  request('https://www.notion.so/api/v3/loadPageChunk', {
    method: 'POST',
    headers: HEADERS,
    body,
    signal: AbortSignal.timeout(15_000)
  })

/**
 * Read a public Notion page through Notion's own page API, the one its public pages load from: no sign-in, so only
 * pages shared to the web work. Pages over 100 blocks come in chunks.
 */
export async function loadNotionPage(
  link: unknown,
  request: typeof fetch = fetch
): Promise<string> {
  const pageId = notionPageId(link)
  if (!pageId)
    throw new Error('Paste a public Notion page link (notion.so, notion.site or app.notion.com).')
  const blocks: Record<string, unknown> = {}
  let stack: unknown[] = []
  for (let chunkNumber = 0; chunkNumber < 10; chunkNumber++) {
    const body = JSON.stringify({
      pageId,
      limit: 100,
      cursor: { stack },
      chunkNumber,
      verticalColumns: false
    })
    // one retry: the connection to Notion is sometimes slow to open
    const r = await post(request, body)
      .catch(() => post(request, body))
      .catch(() => {
        throw new Error('Could not reach Notion. Check the connection and try again.')
      })
    if (!r.ok) throw new Error(`Notion answered ${r.status}. Is the page shared to the web?`)
    const j = (await r.json()) as {
      recordMap?: { block?: Record<string, unknown> }
      cursor?: { stack?: unknown[] }
    }
    Object.assign(blocks, j.recordMap?.block)
    stack = j.cursor?.stack ?? []
    if (stack.length === 0) break
  }
  const text = notionText(blocks, pageId)
  if (!text)
    throw new Error(
      'That Notion page is empty or not public. In Notion, use Share, then Publish to the web.'
    )
  return text
}
