import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'

// the reels live under a temp ~/Movies and userData, and the project's .env sits in the same temp folder
const home = mkdtempSync(join(tmpdir(), 'clipfora-voiceover-'))
vi.mock('electron', () => ({ app: { getPath: () => home, getAppPath: () => home } }))

const { listClips } = await import('./clips')
const { cleanReel } = await import('./cleanup')
const { createReel, reelDir } = await import('./reels')
const { forgetMedia, getWorkspace, importFiles, nameAfterTopic, setText, voiceoverLines } =
  await import('./workspace')
const { deleteVoiceover, makeVoiceover, moveVoiceover } = await import('./voiceover')

/** ElevenLabs as the tests need it: an MP3 for a line, or an error. */
const speaks = (status = 200, detail?: unknown): typeof fetch =>
  vi.fn(async () =>
    status === 200
      ? new Response(new Uint8Array([0xff, 0xfb, 0x90]), {
          headers: { 'content-type': 'audio/mpeg' }
        })
      : new Response(JSON.stringify({ detail }), { status })
  ) as unknown as typeof fetch

/** A reel with one clip cut from a long video, and a song. */
async function reelWithClip(): Promise<{ clip: string; song: string }> {
  const dir = reelDir(createReel())
  mkdirSync(join(dir, 'clips', 'long'), { recursive: true })
  writeFileSync(join(dir, 'clips', 'long', '01-a.mp4'), 'x')
  writeFileSync(join(home, 'song.mp3'), 'x')
  const { resources } = await importFiles([join(home, 'song.mp3')])
  return { clip: listClips()[0].id, song: resources[0].id }
}

beforeEach(() => {
  writeFileSync(join(home, '.env'), 'ELEVENLABS_API_KEY=sk_test\n')
})

test('a line is spoken by ElevenLabs and saved with its clip at the playhead', async () => {
  const { clip } = await reelWithClip()
  const request = speaks()
  const w = await makeVoiceover(clip, '  Wait for the end  ', 1.5, request)
  const path = listClips()[0].path
  expect(w.voiceovers[path]).toEqual([
    expect.objectContaining({ text: 'Wait for the end', start: 1.5 })
  ])
  expect(
    existsSync(join(reelDir(w.reel), 'assets', 'voiceover', `${w.voiceovers[path][0].id}.mp3`))
  ).toBe(true)
  // reel.json keeps which voice spoke it
  const saved = JSON.parse(readFileSync(join(reelDir(w.reel), 'reel.json'), 'utf8'))
  expect(saved.voiceovers['clips/long/01-a.mp4'][0].voice).toBe('TX3LPaxmHKxFdv7VOQHJ')
  // Liam on the multilingual model when .env names neither
  const [url, init] = vi.mocked(request).mock.calls[0]
  expect(url).toBe(
    'https://api.elevenlabs.io/v1/text-to-speech/TX3LPaxmHKxFdv7VOQHJ?output_format=mp3_44100_128'
  )
  expect(JSON.parse(String(init?.body))).toEqual({
    text: 'Wait for the end',
    model_id: 'eleven_multilingual_v2'
  })
})

test('the voice and model in .env speak instead', async () => {
  writeFileSync(
    join(home, '.env'),
    'ELEVENLABS_API_KEY=sk_test\nELEVENLABS_VOICE_ID=myvoice\nELEVENLABS_MODEL_ID=eleven_v3\n'
  )
  const { clip } = await reelWithClip()
  const request = speaks()
  await makeVoiceover(clip, 'Hi', 0, request)
  const [url, init] = vi.mocked(request).mock.calls[0]
  expect(String(url)).toContain('/text-to-speech/myvoice?')
  expect(JSON.parse(String(init?.body)).model_id).toBe('eleven_v3')
})

test('a line ElevenLabs refuses says why, and nothing is saved', async () => {
  const { clip } = await reelWithClip()
  await expect(
    makeVoiceover(clip, 'Hi', 0, speaks(401, { status: 'quota_exceeded', message: 'x' }))
  ).rejects.toThrow('Not enough ElevenLabs credits left for this line')
  await expect(
    makeVoiceover(clip, 'Hi', 0, speaks(401, { status: 'invalid_api_key', message: 'x' }))
  ).rejects.toThrow('The ElevenLabs key in .env is not valid')
  writeFileSync(join(home, '.env'), '')
  await expect(makeVoiceover(clip, 'Hi', 0, speaks())).rejects.toThrow(
    'Add ELEVENLABS_API_KEY to .env'
  )
  expect(Object.keys(getWorkspace().voiceovers)).toEqual([])
})

test('only a clip or an imported video gets a voiceover, and only with words', async () => {
  const { clip, song } = await reelWithClip()
  await expect(makeVoiceover(song, 'Hi', 0, speaks())).rejects.toThrow('Open a clip')
  await expect(makeVoiceover(clip, '   ', 0, speaks())).rejects.toThrow('Type the line')
})

test('a voiceover moves to a new start and is deleted with its audio', async () => {
  const { clip } = await reelWithClip()
  await makeVoiceover(clip, 'One', 1, speaks())
  let w = await makeVoiceover(clip, 'Two', 4, speaks())
  const path = listClips()[0].path
  const [one, two] = w.voiceovers[path]
  w = moveVoiceover(two.id, 0.25)
  expect(w.voiceovers[path].map((l) => [l.text, l.start])).toEqual([
    ['Two', 0.25],
    ['One', 1]
  ])
  expect(moveVoiceover(one.id, -3).voiceovers[path].map((l) => l.start)).toEqual([0, 0.25])
  w = deleteVoiceover(two.id)
  expect(w.voiceovers[path].map((l) => l.text)).toEqual(['One'])
  expect(existsSync(join(reelDir(w.reel), 'assets', 'voiceover', `${two.id}.mp3`))).toBe(false)
  expect(() => moveVoiceover('nope', 1)).toThrow()
})

test('voiceovers stay with their clip when the reel is named after its topic', async () => {
  const { clip } = await reelWithClip()
  await makeVoiceover(clip, 'Stay', 2, speaks())
  setText('info', '# Summer Drop Campaign')
  const name = nameAfterTopic(getWorkspace().reel)
  expect(name).toBe('summer-drop-campaign')
  const w = getWorkspace()
  expect(
    w.voiceovers[join(reelDir(name), 'clips', 'long', '01-a.mp4')]?.map((l) => l.text)
  ).toEqual(['Stay'])
})

test('after Clean up a voiceover whose audio is gone is dropped from the reel', async () => {
  const { clip } = await reelWithClip()
  await makeVoiceover(clip, 'Gone', 0, speaks())
  const reel = getWorkspace().reel
  cleanReel(reelDir(reel))
  forgetMedia(reel)
  expect(getWorkspace().voiceovers).toEqual({})
  expect(JSON.parse(readFileSync(join(reelDir(reel), 'reel.json'), 'utf8')).voiceovers).toEqual({})
})

test('each clip exports with only its own voiceovers, from their audio files', async () => {
  const { clip } = await reelWithClip()
  const dir = reelDir(getWorkspace().reel)
  writeFileSync(join(dir, 'clips', 'long', '02-b.mp4'), 'x')
  const other = listClips().find((c) => c.name === '02-b.mp4')?.id ?? ''
  const w = await makeVoiceover(clip, 'Mine', 2.5, speaks())
  await makeVoiceover(other, 'Theirs', 1, speaks())
  const id = Object.values(w.voiceovers)[0][0].id
  expect(voiceoverLines(join(dir, 'clips', 'long', '01-a.mp4'))).toEqual([
    { file: join(dir, 'assets', 'voiceover', `${id}.mp3`), start: 2.5 }
  ])
})
