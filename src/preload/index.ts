import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { PostKit } from '../shared/postKit'
import type { Caption } from '../shared/srt'
import type {
  ChatEvent,
  CleanupResult,
  ClaudeUsage,
  Credits,
  DownloadEvent,
  ExportEvent,
  ClipCount,
  Fps,
  ReelSummary,
  ThemeSource,
  ThemeState,
  TranscribeEvent,
  Music,
  Workspace
} from '../shared/types'

// Theme before first paint: ask main for the saved theme synchronously, then tag <html> the moment the parser
// creates it (the preload runs before it exists). CSS reads html.dark / html.light, so nothing flashes.
const applyTheme = (dark: boolean): void => {
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.classList.toggle('light', !dark)
}
const initialTheme = ipcRenderer.sendSync('theme:initial') as ThemeState
if (document.documentElement) applyTheme(initialTheme.dark)
else
  new MutationObserver((_, obs) => {
    if (!document.documentElement) return
    applyTheme(initialTheme.dark)
    obs.disconnect()
  }).observe(document, { childList: true })
ipcRenderer.on('theme:changed', (_e, t: ThemeState) => applyTheme(t.dark))

const api = {
  getTheme: (): Promise<ThemeState> => ipcRenderer.invoke('theme:get'),
  setTheme: (source: ThemeSource): Promise<ThemeState> => ipcRenderer.invoke('theme:set', source),
  onThemeChanged: (cb: (t: ThemeState) => void): (() => void) => {
    const fn = (_: unknown, t: ThemeState): void => cb(t)
    ipcRenderer.on('theme:changed', fn)
    return () => ipcRenderer.removeListener('theme:changed', fn)
  },
  /** export the open item (by id) into the reel's output folder; `fill` crops like the preview, else black bars */
  exportItem: (id: string, fill: boolean): Promise<void> =>
    ipcRenderer.invoke('export:start', id, fill),
  stopExport: (): Promise<void> => ipcRenderer.invoke('export:stop'),
  /** the bytes Clean up reel would free in the open reel */
  planCleanup: (): Promise<number> => ipcRenderer.invoke('reel:plan'),
  /** delete the open reel's whole folder after a confirm; the workspace that opens next comes back */
  deleteReel: (): Promise<Workspace> => ipcRenderer.invoke('reel:delete'),
  /** delete the open reel's leftovers after asking; returns the reel and the bytes freed */
  /** `everything` empties every folder of the reel, else only the leftovers after an export */
  cleanupReel: (everything = false): Promise<CleanupResult> =>
    ipcRenderer.invoke('reel:cleanup', everything),
  /** show a finished export in Finder, by its file name */
  revealExport: (name: string): Promise<void> => ipcRenderer.invoke('export:reveal', name),
  onExport: (cb: (e: ExportEvent) => void): (() => void) => {
    const fn = (_: unknown, e: ExportEvent): void => cb(e)
    ipcRenderer.on('export:event', fn)
    return () => ipcRenderer.removeListener('export:event', fn)
  },
  /** the export frame rate, saved across restarts */
  getFps: (): Promise<Fps> => ipcRenderer.invoke('fps:get'),
  setFps: (fps: Fps): Promise<Fps> => ipcRenderer.invoke('fps:set', fps),
  /** how many clips to make from one long video and export together, saved across restarts */
  getClipCount: (): Promise<ClipCount> => ipcRenderer.invoke('clipCount:get'),
  setClipCount: (count: ClipCount): Promise<ClipCount> =>
    ipcRenderer.invoke('clipCount:set', count),
  /** the text of a public Google Doc or Notion page, for the campaign brief; rejects with the reason it could not be read */
  importBrief: (link: string): Promise<string> => ipcRenderer.invoke('brief:import', link),
  /** every reel, the one changed last first */
  listReels: (): Promise<ReelSummary[]> => ipcRenderer.invoke('reels:list'),
  /** make the next new-reel and open it */
  createReel: (): Promise<Workspace> => ipcRenderer.invoke('reels:create'),
  openReel: (name: string): Promise<Workspace> => ipcRenderer.invoke('reels:open', name),
  getWorkspace: (): Promise<Workspace> => ipcRenderer.invoke('workspace:get'),
  /** copy files into the open reel's media folder (a copy that would not fit is refused in a dialog) */
  importFiles: (paths: string[]): Promise<Workspace> =>
    ipcRenderer.invoke('workspace:import', paths),
  /** open the macOS file picker, then import what was chosen */
  pickFiles: (): Promise<Workspace> => ipcRenderer.invoke('workspace:pick'),
  /** fetch a video from a web link (yt-dlp), then import it; progress arrives through onDownload */
  /** download a video link into the reel's footage, or as a reference video */
  downloadLink: (link: string, into: 'media' | 'reference' = 'media'): Promise<void> =>
    ipcRenderer.invoke('download:start', link, into),
  stopDownload: (): Promise<void> => ipcRenderer.invoke('download:stop'),
  onDownload: (cb: (e: DownloadEvent) => void): (() => void) => {
    const fn = (_: unknown, e: DownloadEvent): void => cb(e)
    ipcRenderer.on('download:event', fn)
    return () => ipcRenderer.removeListener('download:event', fn)
  },
  removeResource: (id: string): Promise<Workspace> => ipcRenderer.invoke('workspace:remove', id),
  /** delete a reference video after a confirm */
  removeReference: (id: string): Promise<Workspace> => ipcRenderer.invoke('reference:remove', id),
  /** save what to copy from a reference video */
  setReferenceNote: (id: string, note: string): Promise<void> =>
    ipcRenderer.invoke('reference:note', id, note),
  /** copy dropped videos in as reference videos, up to the limit */
  addReferences: (paths: string[]): Promise<Workspace> =>
    ipcRenderer.invoke('reference:add', paths),
  /** pick reference videos in a file dialog, several at once */
  pickReferences: (): Promise<Workspace> => ipcRenderer.invoke('reference:pick'),
  /** save the reel's music layer, or null for none */
  setMusic: (music: Music | null): Promise<void> => ipcRenderer.invoke('music:set', music),
  /** pick a song in a file dialog and make it the music layer */
  pickSong: (): Promise<Workspace> => ipcRenderer.invoke('music:pick'),
  /** the music layer rendered for one clip or video, as a link to play beside it; null when there is none */
  previewMusic: (id: string): Promise<string | null> => ipcRenderer.invoke('music:preview', id),
  setInfo: (text: string): Promise<void> => ipcRenderer.invoke('workspace:setInfo', text),
  setPrompt: (text: string): Promise<void> => ipcRenderer.invoke('workspace:setPrompt', text),
  /** transcribe an imported file with whisper.cpp; progress arrives through onTranscribe */
  transcribe: (id: string): Promise<void> => ipcRenderer.invoke('transcribe:start', id),
  stopTranscribe: (): Promise<void> => ipcRenderer.invoke('transcribe:stop'),
  onTranscribe: (cb: (e: TranscribeEvent) => void): (() => void) => {
    const fn = (_: unknown, e: TranscribeEvent): void => cb(e)
    ipcRenderer.on('transcribe:event', fn)
    return () => ipcRenderer.removeListener('transcribe:event', fn)
  },
  /** the captions of an imported file, empty until it is transcribed */
  getTranscript: (id: string): Promise<Caption[]> => ipcRenderer.invoke('transcript:get', id),
  /**
   * send a message to the clipping agent; its work arrives through onChat. `openPath` is the file in the preview,
   * `fresh` starts a new conversation. Returns the id its events carry.
   */
  chat: (message: string, openPath: string | null, fresh: boolean): Promise<string> =>
    ipcRenderer.invoke('chat:send', message, openPath, fresh),
  stopChat: (): Promise<void> => ipcRenderer.invoke('chat:stop'),
  onChat: (cb: (e: ChatEvent) => void): (() => void) => {
    const fn = (_: unknown, e: ChatEvent): void => cb(e)
    ipcRenderer.on('chat:event', fn)
    return () => ipcRenderer.removeListener('chat:event', fn)
  },
  /** the last Claude plan reading, or null before the first one */
  getUsage: (): Promise<ClaudeUsage | null> => ipcRenderer.invoke('usage:get'),
  /** about how many more agent runs fit before each window resets, from what recent runs used (null: unknown yet) */
  getRunsLeft: (): Promise<{ session: number | null; week: number | null; runs: number }> =>
    ipcRenderer.invoke('usage:left'),
  /** speak a line with ElevenLabs at `start` seconds of a clip; rejects with the reason when nothing was made */
  makeVoiceover: (id: string, text: string, start: number): Promise<Workspace> =>
    ipcRenderer.invoke('voiceover:make', id, text, start),
  /** move a voiceover to `start` seconds into its clip */
  moveVoiceover: (id: string, start: number): Promise<Workspace> =>
    ipcRenderer.invoke('voiceover:move', id, start),
  /** delete a voiceover and its audio */
  deleteVoiceover: (id: string): Promise<Workspace> => ipcRenderer.invoke('voiceover:delete', id),
  /** a voiceover was made or refused: the credits changed */
  onCreditsSpent: (fn: () => void): (() => void) => {
    const listener = (): void => fn()
    ipcRenderer.on('credits:spent', listener)
    return () => ipcRenderer.removeListener('credits:spent', listener)
  },
  /** ElevenLabs credits left, read again from ElevenLabs */
  readCredits: (): Promise<Credits> => ipcRenderer.invoke('credits:read'),
  /** ask Claude Code for a fresh reading (one tiny Haiku turn) */
  refreshUsage: (): Promise<ClaudeUsage | null> => ipcRenderer.invoke('usage:refresh'),
  onUsage: (cb: (u: ClaudeUsage | null) => void): (() => void) => {
    const fn = (_: unknown, u: ClaudeUsage | null): void => cb(u)
    ipcRenderer.on('usage:changed', fn)
    return () => ipcRenderer.removeListener('usage:changed', fn)
  },
  /** show an imported file or a finished clip in Finder */
  reveal: (id: string): Promise<void> => ipcRenderer.invoke('resource:reveal', id),
  /** open the reel's reference folder in Finder */
  openReference: (): Promise<void> => ipcRenderer.invoke('reel:openReference'),
  copyText: (text: string): Promise<void> => ipcRenderer.invoke('clipboard:write', text),
  /** the post kit beside the clip or export `id`, or null without one */
  getPostKit: (id: string): Promise<PostKit | null> => ipcRenderer.invoke('postKit:get', id),
  /** tick the checklist item that reads `item` in the post kit of `id`, or take the tick off */
  tickPostKit: (id: string, item: string, done: boolean): Promise<PostKit | null> =>
    ipcRenderer.invoke('postKit:tick', id, item, done),
  /** save that the clip `id` was posted now, which starts its submit window */
  postedPostKit: (id: string): Promise<PostKit | null> => ipcRenderer.invoke('postKit:posted', id),
  /** absolute path of a file dropped from Finder */
  pathForFile: (file: File): string => webUtils.getPathForFile(file)
}

export type ClipforaApi = typeof api

contextBridge.exposeInMainWorld('api', api)
