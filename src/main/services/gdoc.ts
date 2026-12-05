/** The document id in a Google Docs link, else null. */
export function googleDocId(link: unknown): string | null {
  if (typeof link !== 'string') return null
  let url: URL
  try {
    url = new URL(link.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.hostname !== 'docs.google.com') return null
  return /^\/document\/(?:u\/\d+\/)?d\/([\w-]{20,})/.exec(url.pathname)?.[1] ?? null
}

/** Google's markdown export as a brief: headings, lists and links stay, images (inlined as base64) go. */
export function googleDocText(markdown: string): string {
  return markdown
    .replace(/^\[image\d+\]:.*$/gm, '')
    .replace(/!\[[^\]]*\]\[image\d+\]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

const NOT_PUBLIC =
  'That Google Doc is not public. In Google Docs, use Share, set General access to Anyone with the link, then import again.'

/** Read a public Google Doc through its export link: no sign-in, so only docs shared as Anyone with the link work. */
export async function loadGoogleDoc(link: unknown, request: typeof fetch = fetch): Promise<string> {
  const id = googleDocId(link)
  if (!id) throw new Error('Paste a Google Docs link (docs.google.com/document/…).')
  const r = await request(`https://docs.google.com/document/d/${id}/export?format=md`, {
    signal: AbortSignal.timeout(30_000)
  }).catch(() => {
    throw new Error('Could not reach Google Docs. Check the connection and try again.')
  })
  // a doc that is not shared answers 401, 403 or 404, or sends the sign-in page instead of markdown
  if (!r.ok || r.headers.get('content-type')?.includes('text/html')) throw new Error(NOT_PUBLIC)
  const text = googleDocText(await r.text())
  if (!text) throw new Error('That Google Doc is empty.')
  return text
}
