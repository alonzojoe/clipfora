import { chatting } from './agent'
import { downloading } from './download'
import { exporting } from './export'
import { transcribing } from './transcribe'
import { importing } from './workspace'

/** The jobs running right now, named for a dialog: "the export", "the clipping agent". */
export const runningJobs = (): string[] =>
  [
    exporting() && 'the export',
    transcribing() && 'the transcription',
    downloading() && 'the download',
    importing() && 'the copy',
    chatting() && 'the clipping agent'
  ].filter((job) => job !== false)
