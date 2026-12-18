import type { Clip, Resource, Voiceover } from './types'

/** The open clip's voiceovers for the agent, so it knows that speech is coming and where. Empty without any. */
export const voiceoverNote = (lines: Voiceover[]): string =>
  lines.length === 0
    ? ''
    : `\nIts voiceovers, which the app mixes in on export: ${lines.map((l) => `“${l.text}” at ${l.start} s`).join(', ')}`

/**
 * The clipping brief, from the editor's three tabs and the prompt: Info is the rules, the videos in Resources are
 * the footage to clip, its songs and images only extras, and Clips is what was already made. Missing files are left out, and so is any part the user
 * left empty. A file's transcript is listed under it.
 */
export function buildBrief(
  info: string,
  resources: Resource[],
  prompt: string,
  clips: Clip[] = [],
  reference: { path: string; note?: string }[] = [],
  /** clips to make from one long video, from the title bar's Clips switch */
  count?: number,
  /** resource id of the reel's music layer */
  song?: string
): string {
  const here = resources.filter((r) => !r.missing)
  const list = (of: Resource[]): string =>
    of
      .map((r) => (r.transcript ? `- ${r.path}\n  transcript: ${r.transcript}` : `- ${r.path}`))
      .join('\n')
  const files = here.filter((r) => r.kind === 'video')
  const layer = here.find((r) => r.id === song)
  const extras = here.filter((r) => r.kind !== 'video' && r !== layer)
  return [
    'Make vertical 9:16 clips (1080 x 1920).',
    info.trim() && `Campaign info:\n${info.trim()}`,
    files.length > 0 && `Source files (the footage to clip):\n${list(files)}`,
    extras.length > 0 && `Other files (not footage, use one only when asked):\n${list(extras)}`,
    layer && `Music layer (the app adds it on export, never put it in a clip):\n- ${layer.path}`,
    clips.length > 0 &&
      `Finished clips (already made, remake one only when asked):\n${clips
        .map(
          (c) =>
            `- ${c.path}: ${c.title}, ${c.start}s to ${c.end}s of ${c.source || 'joined clips'}`
        )
        .join('\n')}`,
    reference.length > 0 &&
      `Reference videos (copy their editing style, never their footage):\n${reference.map((r) => `- ${r.path}${r.note?.trim() ? ` (copy: ${r.note.trim()})` : ''}`).join('\n')}`,
    count &&
      `Clips to make: ${count}. A request for a remake, a join or its own number of clips comes first.`,
    prompt.trim() && `What to make:\n${prompt.trim()}`
  ]
    .filter(Boolean)
    .join('\n\n')
}
