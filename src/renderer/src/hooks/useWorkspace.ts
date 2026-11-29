import { useCallback, useEffect, useState } from 'react'
import type { Workspace } from '../../../shared/types'

/** A video being fetched from a link: its progress, or why it failed. */
export type Download = { percent: number | null; error: string | null }

type Api = {
  workspace: Workspace | null
  /** read it again from disk, for when the agent has written new clips */
  reload: () => void
  /** import files dropped from Finder */
  importPaths: (paths: string[]) => void
  /** open the file picker */
  pick: () => void
  remove: (id: string) => void
  setInfo: (text: string) => void
  setPrompt: (text: string) => void
  download: Download
  /** fetch a video from a web link and import it */
  addLink: (link: string) => void
  cancelLink: () => void
}

/** Imported files, campaign info and prompt. The main process owns and saves them; this mirrors them for the UI. */
export function useWorkspace(): Api {
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [download, setDownload] = useState<Download>({ percent: null, error: null })
  useEffect(() => {
    window.api.getWorkspace().then(setWorkspace)
    return window.api.onDownload((e) => {
      if (e.type === 'progress') setDownload({ percent: e.percent, error: null })
      else if (e.type === 'error') setDownload({ percent: null, error: e.text })
      else setDownload({ percent: null, error: null })
      if (e.type === 'done') setWorkspace(e.workspace)
    })
  }, [])
  const addLink = useCallback((link: string) => {
    window.api.downloadLink(link)
  }, [])
  const cancelLink = useCallback(() => {
    window.api.stopDownload()
  }, [])
  const reload = useCallback(() => {
    window.api.getWorkspace().then(setWorkspace)
  }, [])
  const importPaths = useCallback((paths: string[]) => {
    window.api.importFiles(paths).then(setWorkspace)
  }, [])
  const pick = useCallback(() => {
    window.api.pickFiles().then(setWorkspace)
  }, [])
  const remove = useCallback((id: string) => {
    window.api.removeResource(id).then(setWorkspace)
  }, [])
  // shortcut: saves on every keystroke, debounce it if workspace.json ever grows large
  const setInfo = useCallback((info: string) => {
    setWorkspace((w) => w && { ...w, info })
    window.api.setInfo(info)
  }, [])
  const setPrompt = useCallback((prompt: string) => {
    setWorkspace((w) => w && { ...w, prompt })
    window.api.setPrompt(prompt)
  }, [])
  return {
    workspace,
    reload,
    importPaths,
    pick,
    remove,
    setInfo,
    setPrompt,
    download,
    addLink,
    cancelLink
  }
}
