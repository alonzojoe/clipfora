# 0007 · Speed and bug fixes

Status: built · 2026-12-14

An audit of the whole app. Everything below was reproduced or measured first, in a separate copy of the app with a stand-in for `claude`, so no Claude plan was used. The test reel has a 2 hour video, 3,000 captions and 30 clips, next to 40 other reels.

## Bugs found

| # | What goes wrong | Why it matters |
| --- | --- | --- |
| B1 | Quitting the app leaves its jobs running. An export went on at 105% of a core after the app was gone, and so did the agent. | It heats the Mac, and the agent keeps using the Claude plan with nobody watching. |
| B2 | Closing the window while a job runs loses its progress and the agent's reply. A new window does not know about the job and has no Stop button for it. | The user cannot see or stop the job. |
| B3 | **New chat** while the agent works leaves an empty reply in the new chat, and the next message continues the old chat. | The agent mixes two topics and reads the old one again, which costs more of the plan. |
| B4 | **Stop** shows "claude exited with code 143" and a "Clip request failed" notification. | The user stopped it, nothing failed. |
| B5 | A run that fails is reported twice, with two notifications. | The second message hides the real reason. |
| B6 | The first run in a `new-reel` does not open the new clip. The reel is renamed after its topic, and the clip is remembered under the old name. | Every new reel starts this way. |
| B7 | `reel.json` is written in place. A crash or a full disk in the middle of a save leaves half a file, and the next save replaces it with an empty reel. | The brief, the prompt and the file list are lost. |
| B8 | When one file of a drop cannot be copied, the files copied before it stay in `media` but are never listed. | They take up space and the user does not see them. |
| B9 | Text from `claude`, `yt-dlp` and `ffmpeg` is read in pieces, and an emoji or accent cut between two pieces turns into � characters. | Broken replies, and a download with such a name is reported as failed. |

## Slow parts found

| # | Action | Before | Cause |
| --- | --- | --- | --- |
| P1 | Zoom the timeline one step | 77 ms of CPU, about 5 frames | Every caption and every ruler mark of the 2 hours is drawn, about 10,000 elements, while some 11 captions are on screen. |
| P2 | Music on a 2 hour video | 93 s of work and a 139 MB file, for each change of start, ducking or fade | The preview renders music for the whole video, and old renders are kept. |
| P3 | Type a letter in the prompt | 7.5 ms of CPU, 2.8 ms when idle | The timeline and the preview draw again on every letter, though nothing in them changed. |
| P4 | App size | 1 MB of window code, 460 KB of Devanagari and old-format fonts | The code is not minified, and every Poppins alphabet is bundled. |

Reading a reel takes about 1 ms and listing 41 reels about 3 ms, so those stay as they are.

## Plan

1. Save every app file in one step: write a new file beside it, then swap it in. (B7)
2. Read command output as whole characters, in the one place that starts commands. (B9)
3. List the files that were copied even when a later one fails. (B8)
4. Report each agent run once, and treat a stopped run as stopped. (B4, B5)
5. Ignore what an old chat still says once **New chat** is pressed. (B3)
6. Send the reel's name with the finished clips, so the newest one opens in a renamed reel. (B6)
7. Ask before quitting while a job runs, then stop every job. (B1)
8. Keep the window alive, only hidden, when it is closed while a job runs. (B2)
9. Draw only the captions and ruler marks in view. (P1)
10. Play the music layer in the preview for videos up to 10 minutes, and keep one render per clip. Export still adds it to any length. (P2)
11. Stop drawing the timeline and the preview again when nothing in them changed. (P3)
12. Minify the window code and bundle only the Latin fonts, if it makes the app start faster. (P4)

Each fix gets a test where it has logic to test, and the measurements are taken again at the end.

## Results

| Action | Before | After |
| --- | --- | --- |
| Zoom the timeline one step | 77 ms | 5 ms |
| Elements on the page with a 2 hour video | 10,127 | 631 |
| Type a letter in the prompt | 7.5 ms | 3.1 ms |
| Drag a range, one move | 6.7 ms | 3.1 ms |
| Music on a 2 hour video | 93 s and 139 MB for each change | nothing is rendered |

B1 to B9 were tried again in the running app or in a test, and none of them came back.

Looked at and left alone:

- P4: minifying cut the window code from 1 MB to 0.4 MB, but the app started no faster, about 145 ms to the first paint both ways, and Electron alone is 288 MB. It was not kept.
- Playback uses about 15% of a core, and only about 3% is the app's own code. The rest is Chromium drawing the video.
- Two clips with the same file name from two different long videos still export to the same name, so the second replaces the first. The agent gives clips names of their own, so this needs a rename by hand to happen.
