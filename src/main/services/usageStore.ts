import { app } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import type { ClaudeUsage, RunCost } from '../../shared/types'
import { loginShell } from './shell'
import { claudeFromEvent, fresh, type RateLimitEvent } from './usage'

/** The last reading, kept in userData/usage.json so the meter shows something the moment the app opens. */
const file = (): string => join(app.getPath('userData'), 'usage.json')
let state: ClaudeUsage | null | undefined
const listeners = new Set<(u: ClaudeUsage | null) => void>()

function load(): ClaudeUsage | null {
  if (state !== undefined) return state
  try {
    state = JSON.parse(readFileSync(file(), 'utf8')) as ClaudeUsage
  } catch {
    state = null
  }
  return state
}

/** The current reading, with windows past their reset shown as fresh. */
export function getUsage(): ClaudeUsage | null {
  const u = load()
  return u && { ...u, session: fresh(u.session), week: fresh(u.week) }
}

function save(u: ClaudeUsage): void {
  state = u
  try {
    mkdirSync(dirname(file()), { recursive: true })
    writeFileSync(file(), JSON.stringify(u, null, 2))
  } catch {
    // not fatal: the meter still updates for this session
  }
  const now = getUsage()
  for (const fn of listeners) fn(now)
}

export const onUsage = (fn: (u: ClaudeUsage | null) => void): (() => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Feed every stream-json line of a Claude Code run through here: rate_limit_event lines update the meter. */
export function noteClaudeLine(m: { type?: string }): void {
  if (m.type !== 'rate_limit_event') return
  const u = claudeFromEvent(m as RateLimitEvent, load())
  if (u) save(u)
}

let pinging: Promise<ClaudeUsage | null> | null = null
/**
 * A fresh reading without waiting for a clip request: one tiny Haiku turn ("ok") with no tools, no files and no
 * saved session. It takes about two seconds and a sliver of the 5-hour window, and Claude Code prints the limits.
 */
export function pingClaude(): Promise<ClaudeUsage | null> {
  if (pinging) return pinging
  pinging = new Promise((resolve) => {
    const p = loginShell(
      "claude -p ok --model haiku --tools '' --no-session-persistence --disable-slash-commands --strict-mcp-config --setting-sources '' --output-format stream-json --verbose",
      { cwd: tmpdir() }
    )
    let buf = ''
    p.stdout?.on('data', (b: Buffer) => {
      buf += b.toString()
      const lines = buf.split('\n')
      buf = lines.pop() ?? ''
      for (const line of lines) {
        try {
          noteClaudeLine(JSON.parse(line) as { type?: string })
        } catch {
          // not a JSON line
        }
      }
    })
    const t = setTimeout(() => p.kill('SIGTERM'), 30_000)
    const done = (): void => {
      clearTimeout(t)
      pinging = null
      resolve(getUsage())
    }
    p.on('exit', done)
    p.on('error', done)
  })
  return pinging
}

/** What the last agent runs used, kept in userData/runs.json for the runs-left estimate. */
const runsFile = (): string => join(app.getPath('userData'), 'runs.json')
let runs: RunCost[] | undefined

export function getRunCosts(): RunCost[] {
  if (runs) return runs
  try {
    const list = JSON.parse(readFileSync(runsFile(), 'utf8')) as unknown
    runs = Array.isArray(list) ? (list as RunCost[]).filter((r) => r && typeof r === 'object') : []
  } catch {
    runs = []
  }
  return runs
}

/** Remember one run's cost (the last 20 are kept) and tell the window, so the estimate updates. */
export function recordRun(cost: RunCost): void {
  runs = [...getRunCosts(), cost].slice(-20)
  try {
    mkdirSync(dirname(runsFile()), { recursive: true })
    writeFileSync(runsFile(), JSON.stringify(runs, null, 2))
  } catch {
    // not fatal: the estimate still updates for this session
  }
  const now = getUsage()
  for (const fn of listeners) fn(now)
}
