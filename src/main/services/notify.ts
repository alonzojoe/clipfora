import { type BrowserWindow, Notification, shell } from 'electron'

/** A macOS notification; clicking it runs `onClick`, else brings the window to the front. */
function notify(win: BrowserWindow, title: string, body: string, onClick?: () => void): void {
  if (!Notification.isSupported()) return
  const n = new Notification({ title, body })
  n.on('click', () => {
    if (onClick) return onClick()
    if (win.isDestroyed()) return
    win.show()
    win.focus()
  })
  n.show()
}

/** An export ended: done (Finder opens on the video, and so does a click) or failed. A stopped export stays silent. */
export function notifyExport(
  win: BrowserWindow,
  reel: string,
  result: { path: string; count: number } | { error: string }
): void {
  if ('path' in result) {
    const name = result.path.split('/').pop() ?? result.path
    shell.showItemInFolder(result.path)
    notify(
      win,
      'Export finished',
      `${reel}: ${result.count > 1 ? `${result.count} clips are` : `${name} is`} ready to post.`,
      () => shell.showItemInFolder(result.path)
    )
  } else {
    notify(win, 'Export failed', `${reel}: ${result.error}`)
  }
}

/** The clipping agent finished a request: the clips it made are ready to watch, or it failed. */
export function notifyClips(win: BrowserWindow, reel: string, made: string[], ok: boolean): void {
  if (!ok)
    return notify(win, 'Clip request failed', `${reel}: open Clipfora to see what went wrong.`)
  if (made.length === 0) return
  const title = made.length === 1 ? 'Clip ready to watch' : `${made.length} clips ready to watch`
  notify(win, title, made.length === 1 ? `${reel}: ${made[0]}` : `${reel}: ${made.join(', ')}`)
}

/** 5 minutes left to submit a posted clip's link; a click brings the app back, where the post kit is open. */
export function notifySubmit(win: BrowserWindow, name: string): void {
  notify(win, 'Submit your link', `5 minutes left to submit ${name} on Content Rewards.`)
}
