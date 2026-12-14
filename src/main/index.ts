import { app, BrowserWindow, dialog, nativeImage, nativeTheme, shell } from 'electron'
import { join } from 'node:path'
import { is, optimizer } from '@electron-toolkit/utils'
import devIcon from '../../build/icon.png?asset'
import { registerIpc } from './ipc'
import { handleClipProtocol, registerClipScheme } from './services/protocol'
import { stopExport } from './services/export'
import { runningJobs } from './services/jobs'
import { getTheme } from './services/settings'
import { stopAll } from './services/shell'
import { windowBackground } from './services/theme'

registerClipScheme()
app.setName('Clipfora')

/** the user agreed to quit with jobs running */
let quitting = false

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    title: 'Clipfora',
    backgroundColor: windowBackground(),
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 16, y: 18 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true
    }
  })
  win.on('ready-to-show', () => win.show())
  // closed while a job runs, the window only hides: its progress, Stop button and chat are back with a click on the Dock
  win.on('close', (e) => {
    if (quitting || runningJobs().length === 0) return
    e.preventDefault()
    void win.webContents.executeJavaScript(
      "document.querySelectorAll('video').forEach((v) => v.pause())"
    )
    if (!win.isFullScreen()) return win.hide()
    // hiding a full screen window leaves a black screen behind
    win.once('leave-full-screen', () => win.hide())
    win.setFullScreen(false)
  })
  // links open in the browser (https only); the window itself never navigates away from the app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    if (url !== win.webContents.getURL()) e.preventDefault()
  })
  if (is.dev && process.env['ELECTRON_RENDERER_URL'])
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else win.loadFile(join(__dirname, '../renderer/index.html'))
  return win
}

app.whenReady().then(() => {
  app.on('browser-window-created', (_, w) => optimizer.watchWindowShortcuts(w))
  // apply the saved theme before the window exists, so the first frame is already right
  nativeTheme.themeSource = getTheme()
  handleClipProtocol()
  // `npm run dev` runs inside Electron's own bundle, which would show Electron's icon in the Dock
  if (!app.isPackaged) app.dock?.setIcon(nativeImage.createFromPath(devIcon))
  let win: BrowserWindow | null = createWindow()
  registerIpc(() => win) // once: handlers always talk to the current window
  app.on('activate', () => {
    if (!win || win.isDestroyed()) win = createWindow()
    else win.show()
  })
})

// the jobs are separate programs that would go on without the app, the agent still using the Claude plan: ask, then stop
app.on('before-quit', (e) => {
  const jobs = runningJobs()
  if (quitting || jobs.length === 0) return
  e.preventDefault()
  void dialog
    .showMessageBox({
      type: 'warning',
      buttons: ['Stop and quit', 'Cancel'],
      defaultId: 1,
      cancelId: 1,
      message: 'Quit Clipfora?',
      detail: `This stops ${jobs.join(' and ')}. Work that is not finished is lost.`
    })
    .then(async ({ response }) => {
      if (response !== 0) return
      quitting = true
      stopExport() // its half-written file goes too
      await stopAll()
      app.quit()
    })
})
// small ones nobody waits for, such as a usage reading or the preview's music
app.on('will-quit', () => void stopAll())

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
