import type { BrowserWindow } from 'electron'
import type { ChildProcess } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { buildBrief, voiceoverNote } from '../../shared/brief'
import type { ChatEvent, ClaudeUsage, Clip } from '../../shared/types'
import guide from '../agent/guide.md?raw'

/** The skills the guide points the agent to, bundled with the app: path under agent/skills → file text. */
const skills = import.meta.glob<string>('../agent/skills/**/*', {
  query: '?raw',
  import: 'default',
  eager: true
})
import { clipforaDir, ffmpegBin } from './home'
import { loginShell, q } from './shell'
import { listClips } from './clips'
import { downloading } from './download'
import { exporting } from './export'
import { reelDir } from './reels'
import { transcribing } from './transcribe'
import { notifyClips } from './notify'
import { runCost } from './usage'
import { getUsage, noteClaudeLine, pingClaude, recordRun } from './usageStore'
import { getClipCount } from './settings'
import { getWorkspace, importing, nameAfterTopic } from './workspace'

/**
 * The only commands the agent may run. Headless Claude Code cannot ask for permission, so anything not listed
 * here is refused: media tools only, no scripts and no arbitrary code.
 */
const allowed = (): string[] =>
  [...new Set(['ffmpeg', ffmpegBin(), 'ffprobe', 'whisper-cli', 'yt-dlp', 'ls', 'mkdir'])].map(
    (c) => `Bash(${c}:*)`
  )

/** The parts of Claude Code's `--output-format stream-json` lines that the app reads. */
type StreamPart =
  | { type: 'text'; text?: string }
  | { type: 'tool_use'; name: string; input?: Record<string, unknown> }
type StreamMessage = {
  type: 'system' | 'assistant' | 'user' | 'result' | 'rate_limit_event'
  session_id?: string
  message?: { content?: StreamPart[] }
  is_error?: boolean
  result?: string
  subtype?: string
}

let child: ChildProcess | null = null
let sessionId: string | null = null
let n = 0

const brief = (input: Record<string, unknown> = {}): string => {
  const v = input.command ?? input.file_path ?? input.pattern ?? input.path ?? input.description
  return typeof v === 'string'
    ? v.split('\n')[0].slice(0, 140)
    : JSON.stringify(input).slice(0, 140)
}

/**
 * Create ~/Movies/Clipfora and refresh the agent's instructions there: the guide as CLAUDE.md and the skills it
 * points to in skills/. Both belong to the app, so skills/ is replaced every time.
 */
function prepare(): string {
  const dir = clipforaDir()
  mkdirSync(join(dir, 'models'), { recursive: true })
  writeFileSync(join(dir, 'CLAUDE.md'), guide.replaceAll('{{ffmpeg}}', ffmpegBin()))
  rmSync(join(dir, 'skills'), { recursive: true, force: true })
  for (const [path, text] of Object.entries(skills)) {
    const out = join(dir, 'skills', path.replace('../agent/skills/', ''))
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, text)
  }
  return dir
}

/**
 * The clipping agent is Claude Code running headless in ~/Movies/Clipfora (`claude -p … --output-format
 * stream-json`), on the user's own Claude login. It reads the guide the app writes there, cuts with the media
 * tools above and leaves its clips in clips/. A follow-up message resumes the same session.
 */
export function sendChat(
  win: BrowserWindow,
  message: unknown,
  openPath: unknown,
  fresh: unknown
): string {
  stopChat()
  if (fresh) sessionId = null
  const id = `chat-${++n}`
  const send = (e: ChatEvent): void => {
    if (!win.isDestroyed()) win.webContents.send('chat:event', e)
  }
  if (typeof message !== 'string' || !message.trim()) {
    send({ id, type: 'done', ok: false })
    return id
  }
  const { reel, info, resources, clips, reference, music, voiceovers } = getWorkspace()
  // the reel's clips before the run, by their place in the reel and size: a new file, or a remake that changed one,
  // is what the run made. Places, not paths, since the reel may be renamed after its topic when the run ends.
  const clipsBefore = new Map(listClips(reel).map((c) => [relative(reelDir(reel), c.path), c.size]))
  const madeIn = (r: string): Clip[] =>
    listClips(r).filter((c) => clipsBefore.get(relative(reelDir(r), c.path)) !== c.size)
  const open =
    typeof openPath === 'string' && openPath
      ? `\n\nOpen in the preview right now: ${openPath}${voiceoverNote(voiceovers[openPath] ?? [])}`
      : ''
  // the agent runs in ~/Movies/Clipfora, where its guide and skills are; this is where it writes
  const prompt = `Reel folder: reels/${reel}\n\n${buildBrief(info, resources, message, clips, reference, getClipCount(), music?.id)}${open}`
  const args = [
    'claude -p',
    q(prompt),
    '--output-format stream-json --verbose',
    '--permission-mode acceptEdits',
    // Opus at its default effort, as vfx Studio's chat runs: the user's settings are skipped, which would fall back to Fable
    '--model opus',
    // the user's own hooks, plugins and rules are for their coding sessions, not for this agent
    '--setting-sources project,local',
    `--allowedTools ${allowed().map(q).join(' ')}`,
    sessionId ? `--resume ${q(sessionId)}` : ''
  ].join(' ')
  const proc = loginShell(args, { cwd: prepare() })
  child = proc
  let buf = ''
  let before: ClaudeUsage | null = null
  let errText = ''
  /** claude reported how the run ended, so its exit code has nothing to add */
  let ended = false
  proc.stdout?.on('data', (b: string) => {
    buf += b
    const lines = buf.split('\n')
    buf = lines.pop() ?? ''
    for (const line of lines) {
      let m: StreamMessage
      try {
        m = JSON.parse(line) as StreamMessage
      } catch {
        continue // not a JSON line (a shell banner, a blank line)
      }
      if (m.session_id) sessionId = m.session_id
      noteClaudeLine(m) // plan limits → the usage meter
      // the run's first reading is the 'before' its cost is measured from
      if (m.type === 'rate_limit_event' && !before) before = getUsage()
      if (m.type === 'assistant') {
        for (const part of m.message?.content ?? []) {
          if (part.type === 'text' && part.text?.trim()) send({ id, type: 'text', text: part.text })
          if (part.type === 'tool_use')
            send({ id, type: 'tool', name: part.name, detail: brief(part.input) })
        }
      } else if (m.type === 'result') {
        ended = true
        if (m.is_error)
          send({ id, type: 'error', text: String(m.result ?? m.subtype ?? 'Claude Code stopped') })
        // a run that made clips gives an auto-named reel its topic's name, unless another job is using its files
        const busy = exporting() || transcribing() || downloading() || importing()
        const name = !m.is_error && !busy && madeIn(reel).length > 0 ? nameAfterTopic(reel) : reel
        send({ id, type: 'done', ok: !m.is_error })
        const made = madeIn(name)
        if (made.length > 0) send({ id, type: 'clips', reel: name, ids: made.map((c) => c.id) })
        notifyClips(
          win,
          name,
          made.map((c) => c.title),
          !m.is_error
        )
        // a tiny ping right after gives the 'after' reading: the difference is what this run used
        const start = before
        void pingClaude().then((after) => {
          const cost = runCost(start, after)
          if (!cost) return
          recordRun(cost)
          send({ id, type: 'usage', ...cost })
        })
      }
    }
  })
  proc.stderr?.on('data', (b: string) => {
    errText += b
  })
  proc.on('exit', (code, signal) => {
    // Stop lets go of the process before it ends, and claude then exits with 143
    const stopped = child !== proc || signal !== null
    if (child === proc) child = null
    if (ended) return
    if (stopped) return send({ id, type: 'done', ok: false })
    if (code !== 0) {
      const missing =
        code === 127
          ? 'Claude Code is not installed. In Terminal: npm install -g @anthropic-ai/claude-code'
          : ''
      send({
        id,
        type: 'error',
        text: missing || errText.trim().slice(-800) || `claude exited with code ${code}`
      })
      send({ id, type: 'done', ok: false })
      notifyClips(win, reel, [], false)
    }
  })
  return id
}

export const chatting = (): boolean => child !== null

export function stopChat(): void {
  child?.kill('SIGTERM')
  child = null
}
