import { expect, test } from 'vitest'
import { notionPageId, notionText } from './notion'

test('a public Notion link gives its page id', () => {
  const id = '36b3f2ea-3aed-8092-8881-e4ac26c092d5'
  expect(
    notionPageId(
      'https://app.notion.com/p/WayinVideo-X-Caleb-Hammer_Clipping-Campaign-36b3f2ea3aed80928881e4ac26c092d5'
    )
  ).toBe(id)
  expect(
    notionPageId('https://www.notion.so/Campaign-Brief-36b3f2ea3aed80928881e4ac26c092d5?pvs=4')
  ).toBe(id)
  expect(notionPageId('https://brand.notion.site/36b3f2ea-3aed-8092-8881-e4ac26c092d5')).toBe(id)
})

test('anything that is not a Notion page link has no id', () => {
  expect(notionPageId('https://example.com/36b3f2ea3aed80928881e4ac26c092d5')).toBeNull()
  expect(notionPageId('https://www.notion.so/no-id-here')).toBeNull()
  expect(notionPageId('notion.so/36b3f2ea3aed80928881e4ac26c092d5')).toBeNull()
  expect(notionPageId(42)).toBeNull()
})

/** A block as loadPageChunk returns it: wrapped twice in `value`. */
const block = (id: string, value: Record<string, unknown>): [string, unknown] => [
  id,
  { spaceId: 's', value: { value: { id, ...value }, role: 'reader' } }
]

const blocks = Object.fromEntries([
  block('p', {
    type: 'page',
    properties: { title: [['Brand Clipping Campaign']] },
    content: ['h', 't', 'b1', 'b2', 'n1', 'n2', 'c', 'tb', 'cl', 'img', 'td']
  }),
  block('h', { type: 'sub_header', properties: { title: [['Requirements', [['b']]]] } }),
  block('t', {
    type: 'text',
    properties: {
      title: [
        ['Raw footage: '],
        ['download here', [['a', 'https://drive.google.com/file/d/1kX/view']]]
      ]
    }
  }),
  block('b1', { type: 'bulleted_list', properties: { title: [['Tag @brand in the caption']] } }),
  block('b2', { type: 'bulleted_list', properties: { title: [['No music']] } }),
  block('n1', { type: 'numbered_list', properties: { title: [['Post on TikTok']] } }),
  block('n2', { type: 'numbered_list', properties: { title: [['Submit within 30 minutes']] } }),
  block('c', { type: 'callout', content: ['ct'] }),
  block('ct', { type: 'text', properties: { title: [['Clips under 15 seconds are rejected.']] } }),
  block('tb', {
    type: 'table',
    format: { table_block_column_order: ['x', 'y'] },
    content: ['r1', 'r2']
  }),
  block('r1', {
    type: 'table_row',
    properties: { x: [['Audience', [['b']]]], y: [['US, UK, Canada\n']] }
  }),
  block('r2', { type: 'table_row', properties: { x: [['CPM']], y: [['$1.50']] } }),
  block('cl', { type: 'column_list', content: ['co'] }),
  block('co', { type: 'column', content: ['ctext'] }),
  block('ctext', {
    type: 'text',
    properties: {
      title: [['Example clip: '], ['https://youtu.be/abc', [['a', 'https://youtu.be/abc']]]]
    }
  }),
  block('img', { type: 'image', properties: { title: [['image.png']] } }),
  block('td', {
    type: 'to_do',
    properties: { title: [['Add the disclosure']], checked: [['Yes']] }
  })
])

test('the page becomes a plain-text brief that keeps every link, list and table row', () => {
  expect(notionText(blocks, 'p')).toBe(
    [
      '# Brand Clipping Campaign',
      '',
      '## Requirements',
      'Raw footage: download here (https://drive.google.com/file/d/1kX/view)',
      '- Tag @brand in the caption',
      '- No music',
      '1. Post on TikTok',
      '2. Submit within 30 minutes',
      'Clips under 15 seconds are rejected.',
      'Audience | US, UK, Canada',
      'CPM | $1.50',
      'Example clip: https://youtu.be/abc',
      '- [x] Add the disclosure'
    ].join('\n')
  )
})

test('a page with no readable blocks gives an empty brief', () => {
  expect(notionText({}, 'missing')).toBe('')
})

test('a mention of another Notion page becomes that page link', () => {
  const page = Object.fromEntries([
    block('p', { type: 'page', content: ['m'] }),
    block('m', {
      type: 'text',
      properties: {
        title: [['Clip example: '], ['‣', [['p', '3803f2ea-3aed-80f6-9c2f-dad12db5dc66', 'space']]]]
      }
    })
  ])
  expect(notionText(page, 'p')).toBe(
    'Clip example: https://www.notion.so/3803f2ea3aed80f69c2fdad12db5dc66'
  )
})

test('a link mention, such as an example YouTube Short, becomes its title and link', () => {
  const page = Object.fromEntries([
    block('p', { type: 'page', content: ['m'] }),
    block('m', {
      type: 'text',
      properties: {
        title: [
          [
            '‣',
            [
              [
                'lm',
                { href: 'https://www.youtube.com/shorts/Tw1', title: 'Not Everyone Will Like You' }
              ]
            ]
          ]
        ]
      }
    })
  ])
  expect(notionText(page, 'p')).toBe(
    'Not Everyone Will Like You (https://www.youtube.com/shorts/Tw1)'
  )
})
