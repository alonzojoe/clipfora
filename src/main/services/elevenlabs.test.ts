import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'

// the project folder, where .env lives, is a temp folder
const root = mkdtempSync(join(tmpdir(), 'clipfora-eleven-'))
vi.mock('electron', () => ({ app: { getAppPath: () => root } }))
const { readCredits } = await import('./elevenlabs')

const env = (text: string): void => writeFileSync(join(root, '.env'), text)
const answer = (status: number, body: unknown): typeof fetch =>
  vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch

beforeEach(() => {
  delete process.env.ELEVENLABS_API_KEY
  env('')
})

test('credits are read with the key from .env', async () => {
  env('# ElevenLabs\nexport ELEVENLABS_API_KEY="sk_test" # my key\n')
  const request = answer(200, {
    character_count: 7500,
    character_limit: 10000,
    next_character_count_reset_unix: 1_800_000_000,
    tier: 'creator'
  })
  expect(await readCredits(request)).toMatchObject({
    ok: true,
    used: 7500,
    limit: 10000,
    resetsAt: 1_800_000_000,
    plan: 'creator'
  })
  const [url, init] = vi.mocked(request).mock.calls[0]
  expect(url).toBe('https://api.elevenlabs.io/v1/user/subscription')
  expect(init?.headers).toEqual({ 'xi-api-key': 'sk_test' })
})

test('without a key it says where to put one, and asks nothing', async () => {
  const request = answer(200, {})
  expect(await readCredits(request)).toMatchObject({
    ok: false,
    reason: 'Add ELEVENLABS_API_KEY to .env'
  })
  expect(request).not.toHaveBeenCalled()
})

test('a key without User Read, and no connection, each say so', async () => {
  env('ELEVENLABS_API_KEY=sk_test\n')
  expect(
    await readCredits(answer(401, { detail: { status: 'missing_permissions', message: 'x' } }))
  ).toMatchObject({ ok: false, reason: 'Give the key User Read access on elevenlabs.io' })
  expect(
    await readCredits(answer(401, { detail: { status: 'invalid_api_key', message: 'x' } }))
  ).toMatchObject({ ok: false, reason: 'The ElevenLabs key in .env is not valid' })
  expect(await readCredits(answer(200, 'not json'))).toMatchObject({ ok: false })
  const offline = vi.fn(async () => {
    throw new TypeError('fetch failed')
  }) as unknown as typeof fetch
  expect(await readCredits(offline)).toMatchObject({
    ok: false,
    reason: 'Could not reach ElevenLabs'
  })
})
