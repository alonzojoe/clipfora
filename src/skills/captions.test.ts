import { expect, test } from 'vitest'
// the published skill's script is plain JavaScript, so it runs without a build
import { captions, groups } from '../../skills/clipfora-captions/scripts/captions.mjs'

const word = (text: string, from: number, to: number): object => ({
  text: ` ${text}`,
  offsets: { from, to }
})

test('words are grouped by four, by width, at a sentence end and at a pause', () => {
  const words = [
    word('I', 0, 100),
    word('posted', 100, 400),
    word('less.', 400, 700),
    word('My', 700, 900),
    word('views', 900, 1200),
    word('doubled', 2500, 2900),
    { text: '', offsets: { from: 2900, to: 2900 } }
  ]
  expect(groups(words).map((g: { text: string }[]) => g.map((w) => w.text).join(' '))).toEqual([
    'I posted less.',
    'My views',
    'doubled'
  ])
  // a comma is where the speaker breathes
  expect(
    groups([word('my', 0, 100), word('channel,', 100, 400), word('it', 400, 500)]).length
  ).toBe(2)
  const long = ['extraordinary', 'transformation', 'now'].map((w, i) =>
    word(w, i * 300, i * 300 + 300)
  )
  expect(groups(long).length).toBe(2)
})

test('a caption line is uppercase, timed to its words, with one word in the accent colour', () => {
  const ass = captions([word('this', 200, 500), word('is', 500, 700), word('how', 700, 1100)], {
    accent: '00D4FF'
  })
  // ASS writes colours blue, green, red
  expect(ass).toContain(
    'Dialogue: 0,0:00:00.20,0:00:01.10,Caption,,0,0,0,,{\\fad(60,0)}{\\c&HFFD400&}THIS{\\c&HFFFFFF&} IS HOW'
  )
  expect(ass).toContain('PlayResX: 1080\nPlayResY: 1920')
})

test('the hook and the disclosure show for the first 3 seconds, and only when given', () => {
  const ass = captions([], { hook: 'Posting less\\Nworked', disclosure: '#ad' })
  expect(ass).toContain(
    'Dialogue: 1,0:00:00.00,0:00:03.00,Hook,,0,0,0,,{\\fad(0,150)}Posting less\\Nworked'
  )
  expect(ass).toContain('Dialogue: 1,0:00:00.00,0:00:03.00,Disclosure,,0,0,0,,#ad')
  expect(captions([], {})).not.toContain('Dialogue:')
})

test('spoken braces and backslashes cannot become subtitle commands', () => {
  expect(captions([word('{\\b1}hi', 0, 500)], {})).not.toContain('{\\b1}')
  expect(captions([word('{\\b1}hi', 0, 500)], {})).toContain('B1HI')
})

test('the last word of a phrase is not left alone on screen', () => {
  const words = 'to two videos a week,'.split(' ').map((w, i) => word(w, i * 200, i * 200 + 200))
  expect(groups(words).map((g: { text: string }[]) => g.map((w) => w.text).join(' '))).toEqual([
    'to two videos',
    'a week,'
  ])
})
