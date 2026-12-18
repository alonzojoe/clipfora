import { app } from 'electron'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Credits } from '../../shared/types'

/** KEY=value from a .env file, with `export`, quotes and trailing comments allowed; null when it is not there. */
export function envValue(text: string, key: string): string | null {
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_]\w*)\s*=\s*(.*)$/.exec(line)
    if (!m || m[1] !== key) continue
    const quoted = /^(['"])(.*)\1/.exec(m[2].trim())
    return (quoted ? quoted[2] : m[2].replace(/\s+#.*$/, '').trim()) || null
  }
  return null
}

/**
 * An ElevenLabs setting from the project's .env, else from the environment. Main process only: the key is used for
 * requests to ElevenLabs and never logged, sent to the window or the agent, or written anywhere.
 */
function setting(key: string): string | null {
  let text = ''
  try {
    text = readFileSync(join(app.getAppPath(), '.env'), 'utf8')
  } catch {
    // no .env: the environment may still have it
  }
  return envValue(text, key) || process.env[key] || null
}

const API = 'https://api.elevenlabs.io/v1'

/** Liam, one of ElevenLabs' default voices, which every plan can use. */
const DEFAULT_VOICE = 'TX3LPaxmHKxFdv7VOQHJ'
const DEFAULT_MODEL = 'eleven_multilingual_v2'

/** Why ElevenLabs refused a line, for the user. */
function refusal(
  status: number,
  detail: { status?: string; message?: string } | undefined
): string {
  if (detail?.status === 'quota_exceeded') return 'Not enough ElevenLabs credits left for this line'
  if (detail?.status === 'invalid_api_key' || (status === 401 && !detail?.status))
    return 'The ElevenLabs key in .env is not valid'
  if (detail?.status === 'missing_permissions')
    return 'Give the key Text to Speech access on elevenlabs.io'
  return detail?.message || `ElevenLabs answered ${status}`
}

/** A line spoken by the voice and model in .env, as MP3, and the voice's id. Throws with a reason the user can act on. */
export async function speak(
  text: string,
  request: typeof fetch = fetch
): Promise<{ audio: Buffer; voice: string }> {
  const key = setting('ELEVENLABS_API_KEY')
  if (!key) throw new Error('Add ELEVENLABS_API_KEY to .env')
  const voice = setting('ELEVENLABS_VOICE_ID') ?? DEFAULT_VOICE
  let r: Response
  try {
    r = await request(
      `${API}/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, model_id: setting('ELEVENLABS_MODEL_ID') ?? DEFAULT_MODEL }),
        signal: AbortSignal.timeout(60_000)
      }
    )
  } catch {
    throw new Error('Could not reach ElevenLabs')
  }
  if (!r.ok) {
    const body = (await r.json().catch(() => ({}))) as {
      detail?: { status?: string; message?: string }
    }
    throw new Error(refusal(r.status, body.detail))
  }
  return { audio: Buffer.from(await r.arrayBuffer()), voice }
}

/** The part of ElevenLabs' subscription answer the app reads. */
type Subscription = {
  character_count?: number
  character_limit?: number
  next_character_count_reset_unix?: number
  tier?: string
}

/** The credits left this month. Reading them is free. `request` is the network, swapped out in tests. */
export async function readCredits(request: typeof fetch = fetch): Promise<Credits> {
  const at = Date.now()
  const key = setting('ELEVENLABS_API_KEY')
  if (!key) return { ok: false, reason: 'Add ELEVENLABS_API_KEY to .env', at }
  let r: Response
  try {
    r = await request(`${API}/user/subscription`, {
      headers: { 'xi-api-key': key },
      signal: AbortSignal.timeout(10_000)
    })
  } catch {
    return { ok: false, reason: 'Could not reach ElevenLabs', at }
  }
  const body = (await r.json().catch(() => null)) as
    | (Subscription & { detail?: { status?: string; message?: string } })
    | null
  if (!r.ok) {
    const reason =
      body?.detail?.status === 'missing_permissions'
        ? 'Give the key User Read access on elevenlabs.io'
        : refusal(r.status, body?.detail)
    return { ok: false, reason, at }
  }
  const s = body ?? {}
  if (typeof s.character_count !== 'number' || !(Number(s.character_limit) > 0))
    return { ok: false, reason: 'ElevenLabs sent no credit numbers', at }
  return {
    ok: true,
    used: s.character_count,
    limit: Number(s.character_limit),
    resetsAt: s.next_character_count_reset_unix ?? null,
    plan: s.tier ?? '',
    at
  }
}
