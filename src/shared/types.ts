/** App appearance: follow macOS, or force light or dark. Saved in the app's settings.json. */
export type ThemeSource = 'system' | 'light' | 'dark'
export type ThemeState = { source: ThemeSource; dark: boolean }

export type ResourceKind = 'video' | 'audio' | 'image'

/** A file the user imported. It stays where it is on disk; the app only remembers its path. */
export type Resource = {
  id: string
  path: string
  name: string
  kind: ResourceKind
  /** bytes, 0 when the file is missing */
  size: number
  /** clip://media/<id>, the only way the window reads the file */
  url: string
  /** the file was moved or deleted after it was imported */
  missing: boolean
  /** the SRT the app made of it with whisper.cpp, or null before it is transcribed */
  transcript: string | null
}

/** A finished clip the agent cut, read from a clips.json manifest in ~/Movies/Clipfora/clips. */
export type Clip = {
  id: string
  /** the rendered 9:16 file */
  path: string
  name: string
  title: string
  /** the long video it was cut from, and where in it (seconds) */
  source: string
  start: number
  end: number
  size: number
  /** clip://clip/<id> */
  url: string
}

/** The reel's music layer: one imported song under its clips, heard in the preview and mixed in by Export. */
export type Music = {
  /** the song, an imported audio file */
  id: string
  /** 0 to 1 */
  volume: number
  /** where in the song the clip starts, in seconds */
  start: number
  /** turn the song down while the clip has sound */
  duck: boolean
  /** fade the song out at the end of the clip */
  fade: boolean
}

/** The longest video the preview plays the music layer under, in seconds: rendering it for hours of video is slow and large. */
export const MUSIC_PREVIEW_MAX = 600

/** The most letters one voiceover may have, so a paste by mistake cannot spend a month of credits. */
export const VOICEOVER_MAX = 1000

/** A line spoken by an ElevenLabs voice, at `start` seconds into its clip. */
export type Voiceover = {
  id: string
  text: string
  start: number
  /** clip://voiceover/<id> */
  url: string
}

/** How a song starts out: quiet, under the voice. */
export const DEFAULT_MUSIC: Omit<Music, 'id'> = { volume: 0.3, start: 0, duck: true, fade: true }

/** Everything the editor shows for the open reel: its name, imported files, finished clips, campaign info and prompt draft. */
export type Workspace = {
  reel: string
  resources: Resource[]
  clips: Clip[]
  /** the reel's exports, newest first, shaped like clips so they open in the preview */
  exports: Clip[]
  /** videos in the reel's reference folder: editing styles for the agent to copy */
  reference: Reference[]
  /** the song under the reel's clips, or null */
  music: Music | null
  /** each clip's voiceovers, by the clip's path, in the order they start */
  voiceovers: Record<string, Voiceover[]>
  info: string
  prompt: string
}

/** Progress of a video being fetched from a link. `done` carries the workspace with the new file in it. */
export type DownloadEvent =
  | { type: 'progress'; percent: number }
  | { type: 'done'; workspace: Workspace }
  | { type: 'cancelled' }
  | { type: 'error'; text: string }

/** What the clipping agent (Claude Code, running headless) reports while it works on one message. */
export type ChatEvent =
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'tool'; name: string; detail: string }
  | { id: string; type: 'error'; text: string }
  | { id: string; type: 'done'; ok: boolean }
  /** what the run used of the plan, sent shortly after done */
  | { id: string; type: 'usage'; session: number | null; week: number | null }
  /** the clips the run made or remade, so the window can open the newest, and their reel, which may have a new name */
  | { id: string; type: 'clips'; reel: string; ids: string[] }

/** Progress of the app transcribing an imported file. `done` carries the workspace with the transcript in it. */
export type TranscribeEvent =
  | { id: string; type: 'progress'; percent: number }
  | { id: string; type: 'done'; workspace: Workspace }
  | { id: string; type: 'cancelled' }
  | { id: string; type: 'error'; text: string }

/** One Claude plan window: how much is used (0 to 100) and when it resets (unix seconds). */
export type UsageWindow = { usedPct: number; resetsAt: number | null }
/** ElevenLabs credits this month, read in the main process: the key never reaches the window. */
export type Credits =
  | { ok: true; used: number; limit: number; resetsAt: number | null; plan: string; at: number }
  | { ok: false; reason: string; at: number }

/** Claude Code plan limits (5-hour session and weekly), read from the rate_limit events Claude Code prints. */
export type ClaudeUsage = { session: UsageWindow | null; week: UsageWindow | null; at: number }

/** One reel in the picker. A reel is a folder in ~/Movies/Clipfora/reels holding its files, clips and exports. */
export type ReelSummary = { name: string; clips: number; exports: number; updatedAt: number }

/** Export frame rate. TikTok, Reels and Shorts play at most 60; 120 is kept for places that show more. */
export type Fps = 30 | 60 | 120
export const FPS_OPTIONS: Fps[] = [30, 60, 120]

/** How many clips to make from one long video and export together. */
/** A reference video, with its reference note: what to copy from it, or '' for all of its style. */
export type Reference = Clip & { note: string }

/** The most reference videos a reel holds: each one adds to every clipping run's share of the Claude plan. */
export const REFERENCE_LIMIT = 5

export type ClipCount = 1 | 2 | 3 | 4 | 5
export const CLIP_COUNTS: ClipCount[] = [1, 2, 3, 4, 5]

/** An export of the open item into the reel's output folder: measuring loudness, then encoding, then done. */
export type ExportEvent =
  /** `item` of `items`: which output of a several-clip export is rendering, from 1 */
  | { type: 'progress'; stage: 'loudness' | 'encode'; percent: number; item: number; items: number }
  /** `name` is the first output; `count` outputs landed, `size` bytes in all */
  | { type: 'done'; reel: string; name: string; size: number; count: number }
  | { type: 'cancelled' }
  | { type: 'error'; text: string }

/** What a reel cleanup did: the reel as it is now, and the bytes freed (0 when cancelled or nothing to clean). */
export type CleanupResult = { workspace: Workspace; freed: number }

/** What one agent run used of each plan window, in percent points; null when that window reset during the run. */
export type RunCost = { session: number | null; week: number | null }
