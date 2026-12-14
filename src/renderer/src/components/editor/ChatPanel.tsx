import { ArrowUp, Check, Copy, Loader2, Plus, Sparkles, Square, Wrench } from 'lucide-react'
import type * as React from 'react'
import { memo, useEffect, useRef, useState } from 'react'
import { buildBrief } from '../../../../shared/brief'
import type { ChatEvent, Workspace } from '../../../../shared/types'
import { Button } from '@renderer/components/ui/button'
import { Textarea } from '@renderer/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip'
import { cn } from '@renderer/lib/utils'

const STARTERS = [
  'Find the 5 best moments that stand alone, 20 to 60 seconds each, and cut them with captions',
  'Cut 0:30 to 1:05 of the open video, add word captions and a hook title',
  'Remake the last clip with a slow push-in and a stronger first line'
]

type Part = { kind: 'text' | 'tool' | 'error'; text: string; name?: string }
type Msg = {
  role: 'user' | 'agent'
  id?: string
  parts: Part[]
  done?: boolean
  /** what the run used of the 5-hour session and the week, in percent points */
  used?: { session: number | null; week: number | null }
}

/** "Used 3% of the 5-hour session · 1% of the week"; plans report whole percents, so 0 reads as under 1% */
const usedText = ({ session, week }: { session: number | null; week: number | null }): string => {
  const pct = (n: number): string => (n < 1 ? 'under 1%' : `${Math.round(n)}%`)
  const parts = [
    session !== null && `${pct(session)} of the 5-hour session`,
    week !== null && `${pct(week)} of the week`
  ]
  return `Used ${parts.filter(Boolean).join(' · ')}`
}

type Props = {
  workspace: Workspace | null
  /** the file in the preview, so "this video" means something to the agent */
  openPath: string | null
  /** the draft in the box, saved as the user types */
  onPrompt: (text: string) => void
  /** the agent finished a message: new clips may be on disk */
  onDone: () => void
  /** clips to make from one long video, for the copied brief */
  clipCount: number
}

/** Right panel: tell the clipping agent what to make. It cuts, captions and adds motion, then lists the clips. */
export const ChatPanel = memo(function ChatPanel({
  workspace,
  openPath,
  onPrompt,
  onDone,
  clipCount
}: Props): React.JSX.Element {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const end = useRef<HTMLDivElement>(null)
  const done = useRef(onDone)
  // the run this chat waits for: what an earlier one still says after New chat is not part of it
  const run = useRef<string | null>(null)
  useEffect(() => {
    done.current = onDone
  })

  useEffect(
    () =>
      window.api.onChat((e: ChatEvent) => {
        // a stopped run may have left clips too
        if (e.type === 'done') done.current()
        if (e.type === 'clips') return // App opens the newest in the preview
        if (e.type === 'usage') {
          // it arrives after done, maybe after the next message: attach it to its own run
          const used = { session: e.session, week: e.week }
          setMsgs((ms) => ms.map((m) => (m.role === 'agent' && m.id === e.id ? { ...m, used } : m)))
          return
        }
        if (e.id !== run.current) return
        if (e.type === 'done') setBusy(false)
        setMsgs((ms) => {
          const last = ms[ms.length - 1]
          const cur: Msg =
            last?.role === 'agent' && last.id === e.id
              ? last
              : { role: 'agent', id: e.id, parts: [] }
          const next: Msg =
            e.type === 'done'
              ? { ...cur, done: true }
              : e.type === 'tool'
                ? { ...cur, parts: [...cur.parts, { kind: 'tool', text: e.detail, name: e.name }] }
                : { ...cur, parts: [...cur.parts, { kind: e.type, text: e.text }] }
          return cur === last ? [...ms.slice(0, -1), next] : [...ms, next]
        })
      }),
    []
  )
  // keep the newest message in view
  useEffect(() => {
    if (msgs.length > 0) end.current?.scrollIntoView({ block: 'end' })
  }, [msgs])
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(t)
  }, [copied])

  const prompt = workspace?.prompt ?? ''
  const files = workspace?.resources.filter((r) => !r.missing).length ?? 0

  const send = (): void => {
    const m = prompt.trim()
    if (!m || busy) return
    onPrompt('')
    setBusy(true)
    setMsgs((ms) => [...ms, { role: 'user', parts: [{ kind: 'text', text: m }] }])
    window.api.chat(m, openPath, msgs.length === 0).then((id) => {
      run.current = id
    })
  }
  const stop = (): void => {
    window.api.stopChat()
  }
  const newChat = (): void => {
    window.api.stopChat()
    run.current = null
    setMsgs([])
    setBusy(false)
  }
  const copyBrief = (): void => {
    const brief = buildBrief(
      workspace?.info ?? '',
      workspace?.resources ?? [],
      prompt,
      workspace?.clips,
      workspace?.reference,
      clipCount,
      workspace?.music?.id
    )
    window.api.copyText(brief).then(() => setCopied(true))
  }

  return (
    <aside
      aria-label="Clipping prompt"
      className="flex w-[340px] shrink-0 flex-col border-l bg-panel"
    >
      <div className="flex h-[53px] shrink-0 items-center border-subtle border-b px-3.5 font-semibold">
        Clipping prompt
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden p-3.5">
        {msgs.length === 0 && (
          <>
            <p className="text-muted-foreground leading-relaxed">
              Say what to make. Clipfora hands your campaign info and files to Claude Code on this
              Mac, which finds the moments, cuts them to 9:16, adds captions and motion, and lists
              the clips on the left.
            </p>
            {STARTERS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  onPrompt(s)
                  input.current?.focus()
                }}
                className="rounded-lg border border-border bg-surface px-3 py-2 text-left text-xs hover:border-primary/60 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring"
              >
                {s}
              </button>
            ))}
          </>
        )}
        {msgs.map((m, i) =>
          m.role === 'user' ? (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: messages are only ever appended
              key={i}
              className="max-w-[88%] select-text self-end whitespace-pre-wrap wrap-anywhere rounded-xl rounded-br-sm bg-secondary px-3 py-2 leading-snug"
            >
              {m.parts[0]?.text}
            </div>
          ) : (
            // biome-ignore lint/suspicious/noArrayIndexKey: messages are only ever appended
            <div key={i} className="flex gap-2">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary">
                <Sparkles className="h-3.5 w-3.5 text-primary-foreground" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                {m.parts.map((p, j) =>
                  p.kind === 'tool' ? (
                    <div
                      // biome-ignore lint/suspicious/noArrayIndexKey: parts are only ever appended
                      key={j}
                      className="flex min-w-0 items-center gap-1.5 font-mono text-muted-foreground text-xs"
                    >
                      <Wrench className="h-3 w-3 shrink-0" />
                      <span className="shrink-0">{p.name}</span>
                      <span className="min-w-0 truncate" title={p.text}>
                        {p.text}
                      </span>
                    </div>
                  ) : (
                    <div
                      // biome-ignore lint/suspicious/noArrayIndexKey: parts are only ever appended
                      key={j}
                      className={cn(
                        'select-text whitespace-pre-wrap wrap-anywhere leading-relaxed',
                        p.kind === 'error' && 'text-destructive'
                      )}
                    >
                      {p.text}
                    </div>
                  )
                )}
                {m.used && (m.used.session !== null || m.used.week !== null) && (
                  <div className="text-muted-foreground text-xs">{usedText(m.used)}</div>
                )}
                {!m.done && (
                  <div className="flex items-center gap-1.5 text-muted-foreground text-xs">
                    <Loader2 className="h-3 w-3 animate-spin text-primary" /> working…
                  </div>
                )}
              </div>
            </div>
          )
        )}
        {busy && msgs[msgs.length - 1]?.role === 'user' && (
          <div className="flex items-center gap-1.5 text-muted-foreground text-xs">
            <Loader2 className="h-3 w-3 animate-spin text-primary" /> starting…
          </div>
        )}
        <div ref={end} />
      </div>

      <div className="border-subtle border-t p-2.5">
        <div className="rounded-xl border border-input bg-surface p-2 focus-within:border-primary">
          <Textarea
            ref={input}
            value={prompt}
            onChange={(e) => onPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
            rows={4}
            aria-label="Message the clipping agent"
            placeholder="What should the clips be? Length, style, captions, hook…"
            className="max-h-40 min-h-0 resize-none wrap-anywhere border-0 p-1 focus-visible:ring-0"
          />
          <div className="mt-1.5 flex items-center gap-1.5">
            <Button variant="outline" size="sm" onClick={newChat}>
              <Plus />
              New chat
            </Button>
            <span className="truncate text-muted-foreground text-xs">
              {files} {files === 1 ? 'file' : 'files'}
            </span>
            <div className="flex-1" />
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Copy the brief as text"
                  onClick={copyBrief}
                >
                  {copied ? <Check /> : <Copy />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{copied ? 'Copied' : 'Copy the brief as text'}</TooltipContent>
            </Tooltip>
            {busy ? (
              <Button size="sm" variant="secondary" onClick={stop}>
                <Square />
                Stop
              </Button>
            ) : (
              <Button size="icon-sm" aria-label="Send" onClick={send} disabled={!prompt.trim()}>
                <ArrowUp />
              </Button>
            )}
          </div>
        </div>
      </div>
    </aside>
  )
})
