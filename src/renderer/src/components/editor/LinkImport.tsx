import { Link2, X } from 'lucide-react'
import type * as React from 'react'
import { useState } from 'react'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import type { Download } from '@renderer/hooks/useWorkspace'
import { cn } from '@renderer/lib/utils'

type Props = {
  download: Download
  onAdd: (link: string) => void
  onCancel: () => void
  placeholder?: string
  /** the line under the field */
  hint?: string
  className?: string
}

/** Paste a video link: the app downloads it into ~/Movies/Clipfora/downloads and imports the file. */
export function LinkImport(props: Props): React.JSX.Element {
  const { download, onAdd, onCancel, className } = props
  const placeholder = props.placeholder ?? 'Or paste a Google Drive or video link'
  const hint =
    props.hint ??
    'Google Drive files and folders must be shared as Anyone with the link. Only use videos you own or are allowed to clip.'
  const [link, setLink] = useState('')
  const busy = download.percent !== null

  if (busy) {
    const percent = Math.round(download.percent ?? 0)
    return (
      <div className={cn('mx-2.5 mb-2.5 flex items-center gap-2', className)}>
        <div
          role="progressbar"
          aria-label="Downloading the video"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-input"
        >
          <div
            className="h-full rounded-full bg-primary transition-[width]"
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="tabular w-9 text-right text-muted-foreground text-xs">{percent}%</span>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Cancel the download"
          title="Cancel"
          onClick={onCancel}
        >
          <X />
        </Button>
      </div>
    )
  }

  return (
    <form
      className={cn('mx-2.5 mb-2.5 flex flex-col gap-1.5', className)}
      onSubmit={(e) => {
        e.preventDefault()
        if (!link.trim()) return
        onAdd(link)
        setLink('')
      }}
    >
      <div className="flex gap-1.5">
        <div className="relative flex-1">
          <Link2 className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            aria-label="Video link"
            placeholder={placeholder}
            className="bg-surface pl-8"
          />
        </div>
        <Button type="submit" variant="secondary" disabled={!link.trim()}>
          Add
        </Button>
      </div>
      {download.error ? (
        <p role="alert" className="select-text text-destructive text-xs leading-snug">
          {download.error}
        </p>
      ) : (
        <p className="text-muted-foreground text-xs leading-snug">{hint}</p>
      )}
    </form>
  )
}
