# 0005 · Preview a clip set

Status: planned · 2026-12-12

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
