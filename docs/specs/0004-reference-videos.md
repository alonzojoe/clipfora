# 0004 · Reference videos

Status: built · 2026-12-11 · issues #31, #32, #33 and #34

A reference video shows the agent how to edit: its captions, framing, hook title and effects. Its footage and sound never go in a clip. Reference videos used to live only in a folder opened from Finder. They now have their own tab, take several at once, and each can say what to copy.

## Requirements

| #   | Requirement                                                                                                                                                                                                 |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | A **Reference** tab beside Resources, Clips and Info lists the reel's reference videos with a thumbnail, and shows how many of 5 are in use.                                                                |
| R2  | Clicking a reference video plays it in the preview, and the timeline names its track Reference.                                                                                                             |
| R3  | Each has Show in Finder and Remove. Remove asks first and deletes the copy in the reel.                                                                                                                     |
| R4  | **Add videos** picks several at once, and videos dropped anywhere on the tab are added too. They are copied into the reel's `reference` folder, other files are skipped, and a clashing name gets a number. |
| R5  | A reel holds at most 5 reference videos. Past that, adding refuses and names what was left out, and **Add videos** is greyed out.                                                                           |
| R6  | A TikTok, Reels or YouTube link pasted in the tab downloads into the reference folder, with progress and Stop. A full reel refuses before downloading, and a folder link stops once the reel is full.       |
| R7  | Each reference video has an optional reference note, such as `captions only`, saved as you type and kept with the reel.                                                                                     |
| R8  | The agent's message lists every reference video with its note, and the guide tells it to copy only what a note names.                                                                                       |
| R9  | The tab row fits any panel width: labels stay whole down to 240 px, and the counts show from 340 px.                                                                                                        |

## Decisions

| Question                     | Decision                                                                                      |
| ---------------------------- | --------------------------------------------------------------------------------------------- |
| Own tab or part of Resources | Its own tab, so the footage to clip and the styles to copy stay apart.                        |
| Why a cap of 5               | Each reference video adds frames to every clipping run, which costs the Claude plan.          |
| Which ones the agent uses    | All of them. Removing one is how to stop using it.                                            |
| Where notes are kept         | In `reel.json`, by file name, so a note follows its video and goes when the video is removed. |

## Build plan

1. #31 List reference videos, serve only those to the preview, and show them in a Reference tab with preview, Show in Finder and Remove.
2. #32 Copy several in by drop or Add videos, up to 5, with tests for skipping, numbering and the cap.
3. #33 Download a link into the reference folder through the existing link downloader.
4. #34 Save a note per reference video, list it in the agent's message, and add the guide rule.
