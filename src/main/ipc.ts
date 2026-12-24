import { type BrowserWindow, clipboard, dialog, ipcMain, nativeTheme, net, shell } from 'electron'
import { sendChat, stopChat } from './services/agent'
import { clipPath, exportPath, referencePath } from './services/clips'
import { downloadLink, stopDownload } from './services/download'
import { readCredits } from './services/elevenlabs'
import { existsSync } from 'node:fs'
import { basename, join } from 'node:path'
import { type CleanupResult, DEFAULT_MUSIC, REFERENCE_LIMIT, type Workspace } from '../shared/types'
import { cleanReel, planCleanup, sizeText } from './services/cleanup'
import { exportItem, stopExport } from './services/export'
import { runningJobs } from './services/jobs'
import { AUDIO_EXTENSIONS, EXTENSIONS, VIDEO_EXTENSIONS } from './services/media'
import { previewMusic } from './services/music'
import { notifySubmit } from './services/notify'
import { getPostKit, postedPostKit, remindSubmit, tickPostKit } from './services/postKit'
import { deleteVoiceover, makeVoiceover, moveVoiceover } from './services/voiceover'
import { googleDocId, loadGoogleDoc } from './services/gdoc'
import { loadNotionPage } from './services/notion'
import { createReel, currentReel, deleteReel, listReels, openReel, reelDir } from './services/reels'
import { getClipCount, getFps, getTheme, setClipCount, setFps, setTheme } from './services/settings'
import { runsLeft } from './services/usage'
import { themeState, windowBackground } from './services/theme'
import { getTranscript, stopTranscribe, transcribe } from './services/transcribe'
import { getRunCosts, getUsage, onUsage, pingClaude } from './services/usageStore'
import {
  getWorkspace,
  importFiles,
  forgetMedia,
  addReferences,
  removeReference,
  setReferenceNote,
  setMusic,
  importedId,
  removeResource,
  resourcePath,
  setText
} from './services/workspace'

/** Every handler the window can call. Arguments come from the renderer, so each service checks its own input. */
/** A running job may be reading or writing the reel's folders: say which and stop there. */
async function stillRunning(w: BrowserWindow, what: string): Promise<boolean> {
  const running = runningJobs()
  if (running.length === 0) return false
  await dialog.showMessageBox(w, {
    type: 'info',
    message: 'Not yet: something is still running',
    detail: `Wait for ${running.join(' and ')} to finish, or stop it, then ${what}.`
  })
  return true
}

export function registerIpc(getWin: () => BrowserWindow | null): void {
  ipcMain.on('theme:initial', (e) => {
    e.returnValue = themeState() // sync: the preload reads it before the first paint
  })
  ipcMain.handle('theme:get', () => themeState())
  ipcMain.handle('theme:set', (_e, source: unknown) => {
    setTheme(source)
    nativeTheme.themeSource = getTheme()
    return themeState()
  })
  // macOS appearance changed (or themeSource did): keep the window background in step and tell the UI
  nativeTheme.on('updated', () => {
    const w = getWin()
    if (!w || w.isDestroyed()) return
    w.setBackgroundColor(windowBackground())
    w.webContents.send('theme:changed', themeState())
  })

  ipcMain.handle('fps:get', () => getFps())
  ipcMain.handle('fps:set', (_e, fps: unknown) => setFps(fps))
  ipcMain.handle('clipCount:get', () => getClipCount())
  ipcMain.handle('clipCount:set', (_e, count: unknown) => setClipCount(count))
  // a campaign brief from a public Google Doc or Notion page, as text; a failure rejects with a message for the user
  // through Electron's network stack (Chromium's), which copes better than Node's with a slow connection or a proxy
  ipcMain.handle('brief:import', (_e, link: unknown) =>
    googleDocId(link)
      ? loadGoogleDoc(link, net.fetch as typeof fetch)
      : loadNotionPage(link, net.fetch as typeof fetch)
  )
  ipcMain.handle('reels:list', () => listReels())
  ipcMain.handle('reels:create', () => {
    createReel()
    return getWorkspace()
  })
  ipcMain.handle('reels:open', (_e, name: unknown) => {
    openReel(name)
    return getWorkspace()
  })
  ipcMain.handle('workspace:get', () => getWorkspace())
  // a failed import (no space, unreadable file) is told in a dialog, and the window keeps the reel as it is
  const importOrSay = async (paths: unknown): Promise<Workspace> => {
    try {
      return await importFiles(paths)
    } catch (e) {
      const w = getWin()
      const detail = e instanceof Error ? e.message : String(e)
      if (w)
        await dialog.showMessageBox(w, { type: 'warning', message: 'Could not import', detail })
      return getWorkspace()
    }
  }
  ipcMain.handle('workspace:import', (_e, paths: unknown) => importOrSay(paths))
  ipcMain.handle('workspace:pick', async () => {
    const w = getWin()
    if (!w) return getWorkspace()
    const r = await dialog.showOpenDialog(w, {
      title: 'Import resources',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Video, audio and images', extensions: EXTENSIONS }]
    })
    return r.canceled ? getWorkspace() : importOrSay(r.filePaths)
  })
  // reference videos, dropped or picked: a full reel says which ones it left out
  const addReferencesOrSay = async (paths: unknown): Promise<Workspace> => {
    const w = getWin()
    let added: Awaited<ReturnType<typeof addReferences>>
    try {
      added = await addReferences(paths)
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e)
      if (w) await dialog.showMessageBox(w, { type: 'warning', message: 'Could not add', detail })
      return getWorkspace() // what was copied before the failure shows
    }
    const { workspace, refused } = added
    if (w && refused.length > 0)
      await dialog.showMessageBox(w, {
        type: 'info',
        message: `A reel holds ${REFERENCE_LIMIT} reference videos`,
        detail: `Not added: ${refused.join(', ')}. Remove one to make room.`
      })
    return workspace
  }
  ipcMain.handle('reference:note', (_e, id: unknown, note: unknown) => setReferenceNote(id, note))
  ipcMain.handle('reference:add', (_e, paths: unknown) => addReferencesOrSay(paths))
  ipcMain.handle('reference:pick', async () => {
    const w = getWin()
    if (!w) return getWorkspace()
    const r = await dialog.showOpenDialog(w, {
      title: 'Add reference videos',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Videos', extensions: VIDEO_EXTENSIONS }]
    })
    return r.canceled ? getWorkspace() : addReferencesOrSay(r.filePaths)
  })
  ipcMain.handle('download:start', (_e, link: unknown, into: unknown) => {
    const w = getWin()
    if (w) downloadLink(w, link, into)
  })
  ipcMain.handle('download:stop', () => stopDownload())
  ipcMain.handle('transcribe:start', (_e, id: unknown) => {
    const w = getWin()
    if (w) transcribe(w, id)
  })
  ipcMain.handle('transcribe:stop', () => stopTranscribe())
  ipcMain.handle('transcript:get', (_e, id: unknown) => getTranscript(id))
  // deleting a file's copy asks first, here in the main process, so the window can never delete on its own
  ipcMain.handle('workspace:remove', async (_e, id: unknown) => {
    const w = getWin()
    const path = resourcePath(id)
    if (!w || !path) return getWorkspace()
    const { response } = await dialog.showMessageBox(w, {
      type: 'warning',
      buttons: ['Delete', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      message: `Delete ${basename(path)} from this reel?`,
      detail:
        "Its copy in the reel's media folder and its transcript are deleted. The file you imported it from is not touched."
    })
    return response === 0 ? removeResource(id) : getWorkspace()
  })
  ipcMain.handle('reference:remove', async (_e, id: unknown) => {
    const w = getWin()
    const path = referencePath(id)
    if (!w || !path) return getWorkspace()
    const { response } = await dialog.showMessageBox(w, {
      type: 'warning',
      buttons: ['Delete', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      message: `Delete the reference video ${basename(path)}?`,
      detail:
        "Its copy in the reel's reference folder is deleted, and the agent stops copying its style."
    })
    return response === 0 ? removeReference(id) : getWorkspace()
  })
  // the reel's music layer: the window shows its own change at once, this saves it
  ipcMain.handle('music:set', (_e, music: unknown) => setMusic(music))
  ipcMain.handle('music:preview', (_e, id: unknown) => previewMusic(id))
  // pick a song in a file dialog, import it like any other file, and lay it under the reel's clips
  ipcMain.handle('music:pick', async () => {
    const w = getWin()
    if (!w) return getWorkspace()
    const r = await dialog.showOpenDialog(w, {
      title: 'Add a song',
      properties: ['openFile'],
      filters: [{ name: 'Audio', extensions: AUDIO_EXTENSIONS }]
    })
    if (r.canceled) return getWorkspace()
    const before = getWorkspace()
    const after = await importOrSay(r.filePaths)
    if (after.reel !== before.reel) return after
    const id = importedId(r.filePaths[0])
    if (id) setMusic({ ...(before.music ?? DEFAULT_MUSIC), id, start: 0 })
    return getWorkspace()
  })
  // a voiceover spends credits, so the meter reads them again once it is made or refused
  ipcMain.handle('voiceover:make', async (_e, id: unknown, text: unknown, start: unknown) => {
    try {
      return await makeVoiceover(id, text, start, net.fetch as typeof fetch)
    } finally {
      getWin()?.webContents.send('credits:spent')
    }
  })
  ipcMain.handle('voiceover:move', (_e, id: unknown, start: unknown) => moveVoiceover(id, start))
  ipcMain.handle('voiceover:delete', (_e, id: unknown) => deleteVoiceover(id))
  ipcMain.handle('workspace:setInfo', (_e, text: unknown) => setText('info', text))
  ipcMain.handle('workspace:setPrompt', (_e, text: unknown) => setText('prompt', text))
  // the reel's reference folder in Finder, where the user pastes videos whose editing style the agent copies
  ipcMain.handle('reel:openReference', () =>
    shell.openPath(join(reelDir(currentReel()), 'reference')).then(() => undefined)
  )
  ipcMain.handle('resource:reveal', (_e, id: unknown) => {
    const path = resourcePath(id) ?? clipPath(id) ?? exportPath(id) ?? referencePath(id)
    if (path) shell.showItemInFolder(path)
  })
  ipcMain.handle('chat:send', (_e, message: unknown, openPath: unknown, fresh: unknown) => {
    const w = getWin()
    return w ? sendChat(w, message, openPath, fresh) : ''
  })
  ipcMain.handle('chat:stop', () => stopChat())
  // the Claude usage meter: only the numbers cross IPC
  ipcMain.handle('usage:get', () => getUsage())
  ipcMain.handle('usage:refresh', () => pingClaude())
  // ElevenLabs credits: only the numbers cross IPC, never the key
  ipcMain.handle('credits:read', () => readCredits(net.fetch as typeof fetch))
  ipcMain.handle('usage:left', () => runsLeft(getUsage(), getRunCosts()))
  onUsage((u) => {
    const w = getWin()
    if (w && !w.isDestroyed()) w.webContents.send('usage:changed', u)
  })
  ipcMain.handle('export:start', (_e, id: unknown, fill: unknown) => {
    const w = getWin()
    if (w) void exportItem(w, id, fill)
  })
  ipcMain.handle('export:stop', () => stopExport())
  // show a finished export: only a file in the open reel's output folder, by name
  ipcMain.handle('export:reveal', (_e, name: unknown) => {
    const path = join(reelDir(currentReel()), 'output', basename(String(name)))
    if (existsSync(path)) shell.showItemInFolder(path)
  })
  ipcMain.handle('reel:plan', () => planCleanup(reelDir(currentReel())).bytes)
  // Clean up reel, after an export (leftovers) or from the title bar (`everything`, to free all its space): the
  // window only asks; the plan, the confirm and the deleting all happen here
  ipcMain.handle('reel:cleanup', async (_e, all: unknown): Promise<CleanupResult> => {
    const w = getWin()
    const reel = currentReel()
    const everything = all === true
    const plan = planCleanup(reelDir(reel), everything)
    if (w && everything && plan.bytes === 0)
      await dialog.showMessageBox(w, { type: 'info', message: `${reel} is already empty.` })
    if (!w || plan.bytes === 0) return { workspace: getWorkspace(), freed: 0 }
    if (await stillRunning(w, 'clean up')) return { workspace: getWorkspace(), freed: 0 }
    const { response } = await dialog.showMessageBox(w, {
      type: 'warning',
      buttons: ['Clean up', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      message: `${everything ? 'Empty' : 'Clean up'} ${reel} and free ${sizeText(plan.bytes)}?`,
      detail: `Deletes ${plan.folders.map((f) => `${f.name} (${sizeText(f.bytes)})`).join(', ')}. ${
        everything
          ? 'Every video in this reel goes: sources, the AI clips, exports and references. Only the brief and the prompt stay.'
          : "clips means the AI's preview videos: export the ones you want first. The exports, post kits and the brief stay. New clips from these sources need them imported again."
      }`
    })
    if (response !== 0) return { workspace: getWorkspace(), freed: 0 }
    const freed = cleanReel(reelDir(reel), everything)
    forgetMedia(reel)
    return { workspace: getWorkspace(), freed }
  })
  // Delete reel: its whole folder goes, after a confirm; the newest reel left opens, or a new one
  ipcMain.handle('reel:delete', async () => {
    const w = getWin()
    const reel = currentReel()
    if (!w || (await stillRunning(w, 'delete the reel'))) return getWorkspace()
    const { bytes } = planCleanup(reelDir(reel), true)
    const { response } = await dialog.showMessageBox(w, {
      type: 'warning',
      buttons: ['Delete reel', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      message: `Delete ${reel} and free ${sizeText(bytes)}?`,
      detail:
        'The whole reel folder goes: its sources, AI clips, exports, references, brief and prompt. This cannot be undone.'
    })
    if (response !== 0) return getWorkspace()
    deleteReel(reel)
    return getWorkspace()
  })
  // the post kit beside the open clip or export: the window sends its id, never a path
  ipcMain.handle('postKit:get', (_e, id: unknown) => getPostKit(id))
  ipcMain.handle('postKit:tick', (_e, id: unknown, item: unknown, done: unknown) =>
    tickPostKit(id, item, done)
  )
  ipcMain.handle('postKit:posted', (_e, id: unknown) => {
    const kit = postedPostKit(id)
    // the window is looked up when the reminder comes, since it may have been closed and made again by then
    if (kit?.postedAt)
      remindSubmit(id, kit.postedAt, (name) => {
        const w = getWin()
        if (w) notifySubmit(w, name)
      })
    return kit
  })
  ipcMain.handle('clipboard:write', (_e, text: unknown) => {
    if (typeof text === 'string') clipboard.writeText(text)
  })
}
