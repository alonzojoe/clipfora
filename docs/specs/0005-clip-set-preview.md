# 0005 · Preview a clip set

Status: built · 2026-12-12

The Clips switch makes up to five clips from one long video, but they can only be opened one at a time from the Clips tab. A **clip rail** beside the preview shows the whole clip set, so the clips can be watched in turn and compared before exporting.

## Requirements

| #   | Requirement                                                                                                                                                          |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | When the open video belongs to a clip set of two or more, a rail beside the preview lists every clip in it with a number, a thumbnail and its length.                |
| R2  | With a long video open, the rail lists the clips made from it. With a clip open, it lists that clip's set. With an export open, it lists the reel's exports by name. |
| R3  | Clicking a clip opens it in the preview. The open clip is highlighted and scrolled into view.                                                                        |
| R4  | **Play all** plays the set from the first clip to the last, then stops. Pressing it again stops early.                                                               |
| R5  | `[` and `]` open the previous and next clip, unless the user is typing.                                                                                              |
| R6  | With no clip set, and for reference videos, images and audio, the rail is hidden.                                                                                    |
| R7  | The preview frame keeps its 9:16 shape and shrinks to fit beside the rail on a narrow window.                                                                        |
| R8  | A new reel starts with the Clips switch at 1.                                                                                                                        |

## Decisions

| Question                      | Decision                                                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Where the rail goes           | Beside the frame. A 9:16 frame leaves the sides empty, and a row below would make it shorter.                            |
| What makes a set              | The folder the clips are in: the agent keeps one folder per long video, so clips missing from its manifest are included. |
| Every clip or only the newest | Every clip in the set. Export still renders only the newest ones, as many as the Clips switch says.                      |
| Play several at once          | No. One at a time, so the sound can be judged.                                                                           |

## Build plan

1. Work out the clip set from the open video in one shared function, with tests.
2. Add the rail to the preview, with thumbnails and the open clip highlighted.
3. Add the `[` and `]` keys.
4. Add **Play all**.
5. Update the README.
