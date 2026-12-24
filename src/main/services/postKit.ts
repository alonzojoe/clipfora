import { existsSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { markPosted, type PostKit, readKit, SUBMIT_MS, tickItem } from '../../shared/postKit'
import { clipPath, exportPath } from './clips'
import { saveText } from './save'

/** The post kit file beside the clip or export `id` of the open reel, or null when it has none. */
export function kitFile(id: unknown): string | null {
  const video = clipPath(id) ?? exportPath(id)
  const file = video?.replace(/\.[^./]+$/, '.post.txt')
  return file && existsSync(file) ? file : null
}

/** The post kit of the clip or export `id`, or null. */
export function getPostKit(id: unknown): PostKit | null {
  const file = kitFile(id)
  return file ? readKit(readFileSync(file, 'utf8')) : null
}

/** Rewrite the post kit of `id` with `change`, and give it back as it is now; null without a kit. */
function changeKit(id: unknown, change: (text: string) => string): PostKit | null {
  const file = kitFile(id)
  if (!file) return null
  saveText(file, change(readFileSync(file, 'utf8')))
  return getPostKit(id)
}

/** Tick checklist item `index` of the post kit of `id`, or take the tick off. */
export const tickPostKit = (id: unknown, index: unknown, done: unknown): PostKit | null =>
  typeof index === 'number' && Number.isInteger(index)
    ? changeKit(id, (text) => tickItem(text, index, done === true))
    : null

/** Save that the clip of `id` was posted at `at`, which starts its submit window. */
export const postedPostKit = (id: unknown, at = Date.now()): PostKit | null =>
  changeKit(id, (text) => markPosted(text, at))

/** How long before the submit window closes the reminder comes. */
const REMIND_BEFORE = 5 * 60_000
// shortcut: reminders live only while the app runs; the countdown itself is worked out from the saved time
const reminders = new Map<string, ReturnType<typeof setTimeout>>()

/** Call `say` with the clip's file name 5 minutes before the submit window of `id`, posted at `at`, closes. */
export function remindSubmit(id: unknown, at: number, say: (name: string) => void): void {
  const file = kitFile(id)
  if (!file) return
  clearTimeout(reminders.get(file))
  reminders.delete(file)
  const wait = at + SUBMIT_MS - REMIND_BEFORE - Date.now()
  if (wait <= 0) return
  const name = basename(file).replace(/\.post\.txt$/, '.mp4')
  reminders.set(
    file,
    setTimeout(() => {
      reminders.delete(file)
      say(name)
    }, wait)
  )
}
