import { type ChildProcess, type SpawnOptions, spawn } from 'node:child_process'

/** Single-quote one argument for the shell. */
export const q = (s: string): string => `'${s.replace(/'/g, `'\\''`)}'`

/**
 * Run a command through the user's login shell, so an app opened from Finder still sees the Homebrew PATH
 * (yt-dlp, ffmpeg, whisper-cli, claude). Quote every argument with q().
 */
export function loginShell(cmd: string, opts: SpawnOptions = {}): ChildProcess {
  const sh = process.env.SHELL || '/bin/zsh'
  return spawn(sh, ['-l', '-c', cmd], {
    ...opts,
    env: { ...process.env, FORCE_COLOR: '0', ...opts.env }
  })
}
