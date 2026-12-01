import { app } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { FPS_OPTIONS, type Fps, type ThemeSource } from '../../shared/types'

type Settings = { theme?: ThemeSource; reel?: string; fps?: Fps }

const file = (): string => join(app.getPath('userData'), 'settings.json')

function read(): Settings {
  try {
    return JSON.parse(readFileSync(file(), 'utf8'))
  } catch {
    return {}
  }
}

function write(patch: Settings): void {
  mkdirSync(dirname(file()), { recursive: true })
  writeFileSync(file(), JSON.stringify({ ...read(), ...patch }, null, 2))
}

const THEMES: ThemeSource[] = ['system', 'light', 'dark']

/** Saved appearance (default: follow macOS). */
export const getTheme = (): ThemeSource => {
  const t = read().theme
  return t && THEMES.includes(t) ? t : 'system'
}

export function setTheme(theme: unknown): void {
  if (THEMES.includes(theme as ThemeSource)) write({ theme: theme as ThemeSource })
}

/** The reel that was open last, by name (reels.ts checks it still exists). */
export const getReel = (): string | undefined => read().reel

export function setReel(name: string): void {
  write({ reel: name })
}

/** The export frame rate, 30 unless another was picked. */
export const getFps = (): Fps => {
  const f = read().fps
  return f && FPS_OPTIONS.includes(f) ? f : 30
}

export function setFps(fps: unknown): Fps {
  if (FPS_OPTIONS.includes(fps as Fps)) write({ fps: fps as Fps })
  return getFps()
}
