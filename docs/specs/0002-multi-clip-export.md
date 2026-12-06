# 0002 · Several clips from one long video

Status: built · 2026-12-06

One long video often holds more than one good moment. A **Clips** switch in the title bar sets how many clips to make from it, 1 to 5. The clipping agent makes that many, and **Export** renders all of them in one go, each as its own optimized file in the reel's `output/` folder.

## Requirements

| #   | Requirement                                                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | A **Clips** switch in the title bar, beside the frame rate switch, offers 1, 2, 3, 4 and 5. It is 1 by default and saved across restarts.                                      |
| R2  | Every message to the clipping agent says how many clips to make. A request that asks for something else, such as a remake or a join, comes first.                              |
| R3  | With a long video open in the preview, **Export** renders its newest clips, as many as the switch says. With no clips cut from it yet, it renders the video itself, as before. |
| R4  | With a finished clip open, **Export** renders that one clip, as before.                                                                                                        |
| R5  | Every output is optimized the same way: 1080 × 1920 H.264 at the chosen frame rate, sound balanced to -14 LUFS, index at the front, no hidden metadata.                        |
| R6  | Outputs are rendered one after another and named `<clip-name-in-kebab-case>-final-edit.mp4`, each with its post kit beside it.                                                 |
| R7  | The title bar shows which output is rendering, such as `Exporting 2 of 3 · 40%`. **Stop** ends the run: finished outputs stay, the one rendering is discarded.                 |
| R8  | When the run ends, one notification says how many clips are ready, and Finder opens on the first one.                                                                          |
| R9  | Only one export runs at a time, across all of its outputs.                                                                                                                     |
| R10 | The Clips tab lists every export under **Exported**, newest first. Clicking one plays it in the preview.                                                                       |

## Decisions

| Question                             | Decision                                                                                                                      |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Why a cap of 5                       | Each clip costs agent time and plan usage, and campaigns rarely take more than a few clips from one video.                    |
| Which clips export from a long video | The newest ones cut from it, in the order the Clips tab lists them, so the clips the last request made are the ones exported. |
| Parallel or one by one               | One by one: ffmpeg already uses every core, and one at a time keeps Stop and progress simple.                                 |
| One notification or several          | One for the whole run, so five outputs do not open Finder five times.                                                         |

## Build plan

1. Add the clip count type and its saved setting, next to the frame rate in `settings.ts`, with IPC and a `useClipCount` hook.
2. Add the **Clips** switch to the title bar, built like the frame rate switch.
3. Pass the count into the agent's message in `buildBrief`, and tell the guide what it means.
4. Pick what to export in `exportPlan.ts`: the open clip, or the newest clips cut from the open video, or the video itself. Cover it with tests.
5. Turn the export into a loop over those files in `export.ts`, with `item` and `items` on progress events and a `count` on the done event.
6. Show `Exporting 2 of 3` in the title bar, `Exported 3 clips` on the done line, and one notification.
7. Update the README.

## Risks and open questions

- Clips the agent left out of its manifest have no source, so they never export with a long video. Open one in the preview to export it on its own.
- A run of five long clips takes a while. Stopping keeps the finished outputs, so nothing done is lost.
