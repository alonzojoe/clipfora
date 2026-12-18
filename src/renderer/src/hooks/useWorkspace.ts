import { useCallback, useEffect, useState } from 'react'
import type { Music, ReelSummary, Workspace } from '../../../shared/types'

/** A video being fetched from a link: its progress, or why it failed. */
export type Download = { percent: number | null; error: string | null }

type Api = {
  workspace: Workspace | null
  /** every reel, the one changed last first */
  reels: ReelSummary[]
  /** make the next new-reel and open it */
  newReel: () => void
  openReel: (name: string) => void
  /** delete the open reel's leftovers after the main process asks; resolves to the bytes freed */
  /** `everything` empties the whole reel, else only the leftovers after an export */
  cleanup: (everything?: boolean) => Promise<number>
  /** delete the open reel, after a confirm */
  deleteReel: () => void
  /** read it again from disk, for when the agent has written new clips */
  reload: () => void
  /** show a workspace the main process returned */
  apply: (w: Workspace) => void
  /** import files dropped from Finder */
  importPaths: (paths: string[]) => void
  /** open the file picker */
  pick: () => void
  remove: (id: string) => void
  /** the song under the reel's clips, or null for none */
  setMusic: (music: Music | null) => void
  pickSong: () => void
  /** speak a line at `start` seconds of the item `id`; rejects with the reason when nothing was made */
  makeVoiceover: (id: string, text: string, start: number) => Promise<void>
  moveVoiceover: (id: string, start: number) => void
  deleteVoiceover: (id: string) => void
  setInfo: (text: string) => void
  setPrompt: (text: string) => void
  download: Download
  /** files are being copied into the reel */
  copying: boolean
  /** fetch a video from a web link and import it */
  /** download a link into the footage, or as a reference video */
  addLink: (link: string, into?: 'media' | 'reference') => void
  cancelLink: () => void
}

/**
 * The open reel's files, campaign info and prompt, and the list of reels. The main process owns and saves them;
 * this mirrors them for the UI.
 */
export function useWorkspace(): Api {
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [download, setDownload] = useState<Download>({ percent: null, error: null })
  const [reels, setReels] = useState<ReelSummary[]>([])
  const [copying, setCopying] = useState(false)
  // a reel's place in the list moves when it changes, so the list is read again after each switch
  const show = useCallback((w: Workspace) => {
    setWorkspace(w)
    window.api.listReels().then(setReels)
  }, [])
  useEffect(() => {
    window.api.getWorkspace().then(show)
    return window.api.onDownload((e) => {
      if (e.type === 'progress') setDownload({ percent: e.percent, error: null })
      else if (e.type === 'error') setDownload({ percent: null, error: e.text })
      else setDownload({ percent: null, error: null })
      if (e.type === 'done') setWorkspace(e.workspace)
    })
  }, [show])
  const newReel = useCallback(() => {
    window.api.createReel().then(show)
  }, [show])
  const openReel = useCallback(
    (name: string) => {
      window.api.openReel(name).then(show)
    },
    [show]
  )
  const cleanup = useCallback(
    (everything = false) =>
      window.api.cleanupReel(everything).then(({ workspace, freed }) => {
        show(workspace)
        return freed
      }),
    [show]
  )
  const deleteReel = useCallback(() => {
    window.api.deleteReel().then(show)
  }, [show])
  const addLink = useCallback((link: string, into: 'media' | 'reference' = 'media') => {
    window.api.downloadLink(link, into)
  }, [])
  const cancelLink = useCallback(() => {
    window.api.stopDownload()
  }, [])
  const reload = useCallback(() => {
    window.api.getWorkspace().then(show)
  }, [show])
  // a long video can take a while to copy into the reel, so the panel says so meanwhile
  const copyIn = useCallback((job: Promise<Workspace>) => {
    setCopying(true)
    job.then(setWorkspace).finally(() => setCopying(false))
  }, [])
  const importPaths = useCallback(
    (paths: string[]) => copyIn(window.api.importFiles(paths)),
    [copyIn]
  )
  const pick = useCallback(() => copyIn(window.api.pickFiles()), [copyIn])
  const remove = useCallback((id: string) => {
    window.api.removeResource(id).then(setWorkspace)
  }, [])
  // shortcut: saves on every keystroke, debounce it if workspace.json ever grows large
  const setInfo = useCallback((info: string) => {
    setWorkspace((w) => w && { ...w, info })
    window.api.setInfo(info)
  }, [])
  const setMusic = useCallback((music: Music | null) => {
    setWorkspace((w) => w && { ...w, music })
    window.api.setMusic(music)
  }, [])
  const pickSong = useCallback(() => copyIn(window.api.pickSong()), [copyIn])
  const makeVoiceover = useCallback(
    (id: string, text: string, start: number) =>
      window.api.makeVoiceover(id, text, start).then(setWorkspace, (e: Error) => {
        throw new Error(e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, ''))
      }),
    []
  )
  const moveVoiceover = useCallback((id: string, start: number) => {
    window.api.moveVoiceover(id, start).then(setWorkspace, () => {})
  }, [])
  const deleteVoiceover = useCallback((id: string) => {
    window.api.deleteVoiceover(id).then(setWorkspace, () => {})
  }, [])
  const setPrompt = useCallback((prompt: string) => {
    setWorkspace((w) => w && { ...w, prompt })
    window.api.setPrompt(prompt)
  }, [])
  return {
    workspace,
    reels,
    newReel,
    openReel,
    cleanup,
    deleteReel,
    reload,
    apply: setWorkspace,
    importPaths,
    pick,
    remove,
    setMusic,
    pickSong,
    makeVoiceover,
    moveVoiceover,
    deleteVoiceover,
    setInfo,
    setPrompt,
    download,
    copying,
    addLink,
    cancelLink
  }
}
