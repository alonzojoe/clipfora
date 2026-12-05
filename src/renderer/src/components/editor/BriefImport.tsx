import { FileText, Loader2 } from 'lucide-react'
import type * as React from 'react'
import { useState } from 'react'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'

type Props = { info: string; onInfo: (text: string) => void }

/** Paste a public Google Doc or Notion link: its text becomes the campaign brief, or is added under a brief already there. */
export function BriefImport({ info, onInfo }: Props): React.JSX.Element {
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const load = (): void => {
    if (!link.trim() || busy) return
    setBusy(true)
    setError(null)
    window.api
      .importBrief(link.trim())
      .then((text) => {
        onInfo(info.trim() ? `${info.trimEnd()}\n\n${text}` : text)
        setLink('')
      })
      // IPC wraps the main process's error: keep only its own message
      .catch((e: Error) =>
        setError(e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))
      )
      .finally(() => setBusy(false))
  }
  return (
    <form
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        e.preventDefault()
        load()
      }}
    >
      <div className="flex gap-1.5">
        <div className="relative flex-1">
          <FileText className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            aria-label="Google Doc or Notion link"
            placeholder="Brief in Google Docs or Notion? Paste its link"
            className="bg-surface pl-8"
          />
        </div>
        <Button type="submit" variant="secondary" disabled={!link.trim() || busy}>
          {busy ? <Loader2 className="animate-spin" /> : null}
          Import
        </Button>
      </div>
      {error && (
        <p role="alert" className="select-text text-destructive text-xs leading-snug">
          {error}
        </p>
      )}
    </form>
  )
}
