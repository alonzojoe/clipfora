import { type ChildProcess, type SpawnOptions, spawn } from 'node:child_process'

/** Single-quote one argument for the shell. */
export const q = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`

/** Every command still running, so quitting the app can end them all. */
const running = new Set<ChildProcess>()

/**
 * Run a command through the user's login shell, so an app opened from Finder still sees the Homebrew PATH
 * (yt-dlp, ffmpeg, whisper-cli, claude). Quote every argument with q().
 */
export function loginShell(cmd: string, opts: SpawnOptions = {}): ChildProcess {
  const sh = process.env.SHELL || '/bin/zsh'
  const p = spawn(sh, ['-l', '-c', cmd], {
    ...opts,
    env: { ...process.env, FORCE_COLOR: '0', ...opts.env }
  })
  // as text, so an emoji or accent cut between two pieces of output arrives whole
  p.stdout?.setEncoding('utf8')
  p.stderr?.setEncoding('utf8')
  running.add(p)
  p.on('exit', () => running.delete(p))
  p.on('error', () => running.delete(p))
  return p
}

/** A job run in its own process group (spawned with `detached: true`), so stopping it ends every command in it. */
export function stopGroup(proc: ChildProcess | null): void {
  if (!proc?.pid) return
  try {
    process.kill(-proc.pid, 'SIGTERM')
  } catch {
    proc.kill('SIGTERM') // not in a group of its own, or the group is already gone
  }
}

/**
 * Stop every command the app started, and wait up to 3 seconds for them to end. Again and again, since a job with
 * several steps may start its next one when the first is stopped.
 */
export async function stopAll(): Promise<void> {
  for (let i = 0; i < 30 && running.size > 0; i++) {
    for (const p of running) stopGroup(p)
    await new Promise((r) => setTimeout(r, 100))
  }
}
