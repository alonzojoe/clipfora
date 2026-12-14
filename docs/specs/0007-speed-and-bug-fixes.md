# 0007 · Speed and bug fixes

Status: planned · 2026-12-14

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
