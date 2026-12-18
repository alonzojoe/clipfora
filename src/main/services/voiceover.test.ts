import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'

// the reels live under a temp ~/Movies and userData, and the project's .env sits in the same temp folder
const home = mkdtempSync(join(tmpdir(), 'clipfora-voiceover-'))
vi.mock('electron', () => ({ app: { getPath: () => home, getAppPath: () => home } }))

const { listClips } = await import('./clips')
const { createReel, reelDir } = await import('./reels')
const { getWorkspace, importFiles } = await import('./workspace')
const { makeVoiceover } = await import('./voiceover')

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
