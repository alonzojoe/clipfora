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
  if (r.status === 401)
    return { ok: false, reason: 'Give the key User Read access on elevenlabs.io', at }
  if (!r.ok) return { ok: false, reason: `ElevenLabs answered ${r.status}`, at }
  const s = (await r.json()) as Subscription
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
