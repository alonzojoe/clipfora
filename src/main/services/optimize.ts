import { existsSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { ffmpegBin } from './home'
import { type Codecs, freeName, optimizeArgs, videoPlan } from './media'
import { loginShell, q } from './shell'

/** Run one command and resolve with its exit code and stdout. */
function run(cmd: string): Promise<{ code: number | null; stdout: string }> {
  return new Promise((resolve) => {
    const p = loginShell(cmd)
    let stdout = ''
    p.stdout?.on('data', (b: Buffer) => {
      stdout += b.toString()
    })
    p.on('error', () => resolve({ code: 1, stdout }))
    p.on('exit', (code) => resolve({ code, stdout }))
  })
}

async function codecs(path: string): Promise<Codecs | null> {
  const args = ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name', '-of', 'json', path]
  const r = await run(['ffprobe', ...args].map(q).join(' '))
  try {
    const streams =
      (JSON.parse(r.stdout) as { streams?: { codec_type?: string; codec_name?: string }[] })
        .streams ?? []
    const first = (type: string): string | null =>
      streams.find((s) => s.codec_type === type)?.codec_name ?? null
    return { video: first('video'), audio: first('audio') }
  } catch {
    return null
  }
}

/**
 * Turn a video in a reel's media folder into an optimized mp4 beside it and return the mp4's path. H.264 with AAC is
 * only rewrapped (seconds); anything else is re-encoded to H.264. The original is replaced only once the mp4 is
 * complete, and kept as it is if ffmpeg fails, so nothing is lost.
 */
export async function toMp4(path: string): Promise<string> {
  const c = await codecs(path)
  if (!c?.video) return path // not a video ffprobe can read: keep it as it is
  const dir = dirname(path)
  const stem = basename(path, extname(path))
  const part = join(dir, `.${stem}.optimizing.mp4`)
  const r = await run([ffmpegBin(), ...optimizeArgs(path, part, videoPlan(c))].map(q).join(' '))
  if (r.code !== 0 || !existsSync(part)) {
    rmSync(part, { force: true })
    return path
  }
  const target =
    extname(path).toLowerCase() === '.mp4'
      ? path
      : join(
          dir,
          freeName(
            `${stem}.mp4`,
            readdirSync(dir).filter((f) => !f.startsWith('.'))
          )
        )
  renameSync(part, target)
  if (target !== path) rmSync(path, { force: true })
  return target
}
