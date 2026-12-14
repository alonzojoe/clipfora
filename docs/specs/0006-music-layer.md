# 0006 · Music layer

Status: built · 2026-12-12

A song could be imported, but only the agent could mix it in, with no control over how loud it is or where it starts. A reel now has a **music layer**: one song under its clips, heard in the preview and mixed in by **Export**.

## Requirements

| #   | Requirement                                                                                                                                                      |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | A **Music** row under the timeline picks the reel's song from its imported audio files, or adds a new one from a file dialog.                                    |
| R2  | The song has a volume from 0 to 100%, a start point, **Lower under voice** and **Fade out**. They are saved with the reel.                                       |
| R3  | The preview plays the music layer in step with the video, through play, pause, seeking and **Play all**.                                                         |
| R4  | **Export** mixes the music layer into every output, then balances the whole mix to -14 LUFS.                                                                     |
| R5  | **Lower under voice** turns the song down while the clip has sound, and back up in the gaps.                                                                     |
| R6  | A song shorter than the clip starts again from its beginning. One that is longer is cut, with a 2 second fade when **Fade out** is on.                           |
| R7  | The preview has music exactly when Export would add it: on clips, and on a long video with no clips yet. Exports already have it, and reference videos never do. Videos over 10 minutes are exported with it but play without it, see [0007](0007-speed-and-bug-fixes.md). |
| R8  | Removing the song from the reel, or cleaning the reel up, removes the music layer.                                                                               |
| R9  | The agent is told that songs and images are not footage, and to leave the music layer out of its clips.                                                          |

## Decisions

| Question                           | Decision                                                                                                                                        |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Per clip or per reel               | Per reel. A campaign usually names one sound, and every clip of the set then matches.                                                           |
| In the clip or on export           | On export. The song or its volume can change without another agent run, and the clip keeps its clean sound for a remake.                        |
| How the preview matches the export | Both use the same ffmpeg filter. The app renders the music alone for the open clip and plays it beside the video, with the volume applied live. |
| Who may use which song             | The user. Many briefs ban outside music and some require a track, so nothing is added by default.                                               |

## Build plan

1. Write the mix filter in one place, with tests.
2. Save the music layer in `reel.json`.
3. Mix it into Export.
4. Render the music alone for the preview and serve it to the window.
5. Play it in step with the video, and add the Music row.
6. Tell the agent what songs are for.
7. Update the README.
