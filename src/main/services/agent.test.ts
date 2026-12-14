import type { BrowserWindow } from 'electron'
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, expect, test, vi } from 'vitest'
import type { ChatEvent } from '../../shared/types'

// the reels live under a temp ~/Movies and userData, and the login shell is a script with its own `claude`
const home = mkdtempSync(join(tmpdir(), 'clipfora-agent-'))
vi.mock('electron', () => ({ app: { getPath: () => home } }))
const notifyClips = vi.fn()
vi.mock('./notify', () => ({ notifyClips, notifyExport: vi.fn() }))

const claude = (script: string): void => {
  const shell = join(home, 'shell.sh')
  writeFileSync(
    shell,
    `#!/bin/bash\nclaude() {\n  [ "$2" = ok ] && return 0\n${script}\n}\neval "$3"\n`
  )
  chmodSync(shell, 0o755)
  process.env.SHELL = shell
}

const { chatting, sendChat, stopChat } = await import('./agent')
const { createReel, reelDir } = await import('./reels')
const { setText } = await import('./workspace')

let events: ChatEvent[] = []
const win = {
  isDestroyed: () => false,
  webContents: { send: (_channel: string, e: ChatEvent) => events.push(e) }
} as unknown as BrowserWindow
const types = (): string[] => events.map((e) => e.type)

beforeEach(() => {
  events = []
  notifyClips.mockClear()
  createReel()
})

test('a run that fails says why once', async () => {
  claude(`  echo '{"type":"result","is_error":true,"result":"You have hit your limit"}'; exit 1`)
  sendChat(win, 'clip it', null, true)
  await vi.waitFor(() => expect(chatting()).toBe(false), 5000)
  expect(types().filter((t) => t !== 'usage')).toEqual(['error', 'done'])
  expect(events[0]).toMatchObject({ text: 'You have hit your limit' })
  expect(notifyClips).toHaveBeenCalledTimes(1)
})

test('a crash without a result is still reported', async () => {
  claude(`  echo 'no such model' >&2; exit 1`)
  sendChat(win, 'clip it', null, true)
  await vi.waitFor(() => expect(types()).toEqual(['error', 'done']), 5000)
  expect(events[0]).toMatchObject({ text: 'no such model' })
})

test('Stop is not a failure, though claude exits with 143', async () => {
  claude(`  trap 'exit 143' TERM; echo '{"type":"system"}'; while :; do sleep 0.05; done`)
  sendChat(win, 'clip it', null, true)
  await new Promise((r) => setTimeout(r, 300))
  stopChat()
  await vi.waitFor(() => expect(types()).toEqual(['done']), 5000)
  expect(notifyClips).not.toHaveBeenCalled()
})

test('the finished clips name their reel, renamed after its topic', async () => {
  const reel = createReel()
  setText('info', '# Vice City')
  claude(
    `  mkdir -p '${reelDir(reel)}/clips/long'; echo x > '${reelDir(reel)}/clips/long/01-a.mp4'\n` +
      `  echo '{"type":"result","is_error":false}'`
  )
  sendChat(win, 'clip it', null, true)
  await vi.waitFor(() => expect(types()).toContain('clips'), 5000)
  expect(events.find((e) => e.type === 'clips')).toMatchObject({ reel: 'vice-city' })
})
