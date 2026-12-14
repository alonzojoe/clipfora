import { type ChildProcess, type SpawnOptions, spawn } from 'node:child_process'

/** Single-quote one argument for the shell. */
export const q = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`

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
  return p
}

/** A job run in its own process group (spawned with `detached: true`), so stopping it ends every command in it. */
export function stopGroup(proc: ChildProcess | null): void {
  if (!proc?.pid) return
  try {
    process.kill(-proc.pid, 'SIGTERM')
  } catch {
    proc.kill('SIGTERM') // the group is already gone
  }
}
