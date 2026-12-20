#!/usr/bin/env node
// Turns whisper-cli's word timings into a styled .ass subtitle file for a 1080x1920 clip. No dependencies.
//   node captions.mjs words.json out.ass [--accent 00D4FF] [--hook "Line one\NLine two"] [--disclosure "#ad"] [--pop]
// Use - instead of words.json for a clip that only gets a hook or a disclosure.
import { readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

/** At most this many words and letters in one caption, so it fits on one line. */
const MAX_WORDS = 4
const MAX_LETTERS = 20
/** A silence this long, in milliseconds, starts a new caption. */
const PAUSE = 600

const HEAD = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,Arial Black,84,&H00FFFFFF,&H00FFFFFF,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,6,2,2,80,80,520,1
Style: Hook,Arial Black,96,&H00FFFFFF,&H00FFFFFF,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,7,2,8,80,80,300,1
Style: Disclosure,Arial,60,&H00FFFFFF,&H00FFFFFF,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,4,1,8,80,80,215,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`

/** 1234 ms as 0:00:01.23 */
const time = (ms) => {
  const cs = Math.round(ms / 10)
  const two = (n) => String(n).padStart(2, '0')
  return `${Math.floor(cs / 360000)}:${two(Math.floor(cs / 6000) % 60)}:${two(Math.floor(cs / 100) % 60)}.${two(cs % 100)}`
}

const fits = (words) =>
  words.length <= MAX_WORDS && words.map((w) => w.text).join(' ').length <= MAX_LETTERS

/** Whisper's entries as caption groups of { text, from, to }, without the empty ones. */
export function groups(transcription) {
  const phrases = []
  for (const entry of transcription) {
    // braces and backslashes would be read as subtitle commands
    const text = entry.text.replace(/[{}\\]/g, '').trim()
    if (!text) continue
    const word = { text, from: entry.offsets.from, to: entry.offsets.to }
    const last = phrases.at(-1)?.at(-1)
    if (!last || /[.,;:!?]$/.test(last.text) || word.from - last.to >= PAUSE) phrases.push([word])
    else phrases.at(-1).push(word)
  }
  return phrases.flatMap((phrase) => {
    const out = [[]]
    for (const word of phrase) {
      const line = out.at(-1)
      if (line.length === 0 || fits([...line, word])) line.push(word)
      else out.push([word])
    }
    // a last word on its own takes the one before it along
    const [before, end] = out.slice(-2)
    if (end?.length === 1 && before.length > 2 && fits([before.at(-1), ...end]))
      end.unshift(before.pop())
    return out
  })
}

/** The whole .ass file. `accent` is RRGGBB; `hook` and `disclosure` show for the first 3 seconds. */
export function captions(transcription, { accent = '00D4FF', hook, disclosure, pop = false } = {}) {
  const [, r, g, b] = /^#?(..)(..)(..)$/.exec(accent.toUpperCase()) ?? []
  if (!r || /[^0-9A-F]/.test(r + g + b)) throw new Error(`Not a colour like 00D4FF: ${accent}`)
  const lines = []
  if (hook) lines.push(`Dialogue: 1,0:00:00.00,0:00:03.00,Hook,,0,0,0,,{\\fad(0,150)}${hook}`)
  if (disclosure) lines.push(`Dialogue: 1,0:00:00.00,0:00:03.00,Disclosure,,0,0,0,,${disclosure}`)
  const effect = pop ? '{\\fad(60,0)\\fscx85\\fscy85\\t(0,90,\\fscx100\\fscy100)}' : '{\\fad(60,0)}'
  const all = groups(transcription)
  all.forEach((group, i) => {
    // the longest word usually carries the group
    const key = group.reduce((a, w) => (w.text.length > a.text.length ? w : a))
    const text = group
      .map((w) =>
        w === key
          ? `{\\c&H${b}${g}${r}&}${w.text.toUpperCase()}{\\c&HFFFFFF&}`
          : w.text.toUpperCase()
      )
      .join(' ')
    // whisper's times can overlap: a caption leaves when the next one comes
    const end = Math.min(group.at(-1).to, all[i + 1]?.[0].from ?? Infinity)
    lines.push(`Dialogue: 0,${time(group[0].from)},${time(end)},Caption,,0,0,0,,${effect}${text}`)
  })
  return `${HEAD}${lines.join('\n')}\n`
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      accent: { type: 'string' },
      hook: { type: 'string' },
      disclosure: { type: 'string' },
      pop: { type: 'boolean' }
    }
  })
  const [from, to] = positionals
  if (!from || !to) {
    console.error(
      'Usage: node captions.mjs <words.json or -> <out.ass> [--accent RRGGBB] [--hook text] [--disclosure text] [--pop]'
    )
    process.exit(1)
  }
  const words = from === '-' ? [] : JSON.parse(readFileSync(from, 'utf8')).transcription
  writeFileSync(to, captions(words, values))
  console.log(`${to}: ${groups(words).length} captions`)
}
