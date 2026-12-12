import type { ChildProcess } from 'node:child_process'
import { loginShell, q } from './shell'

export type Run = {
  code: number | null
  signal: NodeJS.Signals | null
  stdout: string
  stderr: string
}

/**
 * Run one command in its own process group, so stopGroup() ends it whole. `onStart` gets the process and `onOut` sees
 * stdout as it arrives.
 */
export function runCommand(
  cmd: string,
  onStart: (p: ChildProcess) => void,
  onOut?: (chunk: string) => void
): Promise<Run> {
  return new Promise((resolve) => {
    const p = loginShell(cmd, { detached: true })
    onStart(p)
    let stdout = ''
    let stderr = ''
    p.stdout?.on('data', (b: Buffer) => {
      const text = b.toString()
      stdout = (stdout + text).slice(-20_000)
      onOut?.(text)
    })
    p.stderr?.on('data', (b: Buffer) => {
      stderr = (stderr + b.toString()).slice(-20_000)
    })
    p.on('error', (e) => resolve({ code: 1, signal: null, stdout, stderr: e.message }))
    p.on('exit', (code, signal) => resolve({ code, signal, stdout, stderr }))
  })
}

export const command = (bin: string, args: string[]): string => [bin, ...args].map(q).join(' ')

/** The file's length in seconds and whether it has sound, or null when it cannot be read. */
export async function probe(
  path: string,
  onStart: (p: ChildProcess) => void
): Promise<{ duration: number; audio: boolean } | null> {
  const r = await runCommand(
    command('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration:stream=codec_type',
      '-of',
      'json',
      path
    ]),
    onStart
  )
  try {
    const j = JSON.parse(r.stdout) as {
      format?: { duration?: string }
      streams?: { codec_type?: string }[]
    }
    return {
      duration: Number(j.format?.duration) || 0,
      audio: (j.streams ?? []).some((s) => s.codec_type === 'audio')
    }
  } catch {
    return null
  }
}
