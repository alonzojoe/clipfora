import { app } from 'electron'
import { join } from 'node:path'

/** ~/Movies/Clipfora: downloads, the speech model, the agent's work files and the finished clips. */
export const clipforaDir = (): string => join(app.getPath('videos'), 'Clipfora')
