import { describe, expect, it } from 'vitest'
import { googleDocId, googleDocText, loadGoogleDoc } from './gdoc'

const ID = '1-VTXQWHUmx9BfrFDHi61IX5vL9xeKXO4WOj1fdd4bcc'

describe('googleDocId', () => {
  it('reads the id from edit, tab and account links', () => {
    expect(googleDocId(`https://docs.google.com/document/d/${ID}/edit?tab=t.0`)).toBe(ID)
    expect(googleDocId(`https://docs.google.com/document/u/1/d/${ID}/view`)).toBe(ID)
  })
  it('refuses other links', () => {
    expect(googleDocId(`https://docs.google.com/spreadsheets/d/${ID}/edit`)).toBeNull()
    expect(googleDocId(`http://docs.google.com/document/d/${ID}/edit`)).toBeNull()
    expect(googleDocId('https://www.notion.so/page')).toBeNull()
    expect(googleDocId(42)).toBeNull()
  })
})

describe('googleDocText', () => {
  it('keeps text and links, drops inlined images', () => {
    const md =
      '# **Brief**\n\n![][image1]\n\n* Clip [the VOD](https://kick.com/x)\n\n\n\n[image1]: <data:image/png;base64,AAAA>\n'
    expect(googleDocText(md)).toBe('# **Brief**\n\n* Clip [the VOD](https://kick.com/x)')
  })
})

describe('loadGoogleDoc', () => {
  const answer = (status: number, type: string, body: string): typeof fetch =>
    (async () => new Response(body, { status, headers: { 'content-type': type } })) as typeof fetch

  it('returns the brief of a public doc', async () => {
    const text = await loadGoogleDoc(
      `https://docs.google.com/document/d/${ID}/edit`,
      answer(200, 'text/x-markdown', '# Hi')
    )
    expect(text).toBe('# Hi')
  })
  it('says how to share a doc that is not public', async () => {
    const link = `https://docs.google.com/document/d/${ID}/edit`
    await expect(loadGoogleDoc(link, answer(404, 'text/html', ''))).rejects.toThrow(/not public/)
    await expect(loadGoogleDoc(link, answer(200, 'text/html', '<html>'))).rejects.toThrow(
      /not public/
    )
  })
})
