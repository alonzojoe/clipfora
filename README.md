## Clipfora

A macOS app for clipping long videos into 9:16 content, built with Electron, React, TypeScript and Tailwind CSS.

| Panel                       | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Reels** (title bar)       | Every reel is a folder in `~/Movies/Clipfora/reels` with its own files, clips, brief and exports. **New reel** beside the logo makes the next `new-reel`, and the picker beside it switches reels. The app reopens the last one. On the right, the **30 · 60 · 120** switch sets the export frame rate; TikTok, Reels and Shorts play at most 60. **Export** renders the clip or video open in the preview into the reel's `output` folder as `<name>-<fps>fps.mp4`: 1080 × 1920, filled or fitted like the preview, sound balanced to -14 LUFS. After an export, **Clean up reel** deletes the reel's copied sources, transcripts, fetched assets and scratch files once you confirm; clips and exports stay. |
| **Resources** (left)        | Drop or browse for video, audio and images, or paste a video link. Files are copied into the reel's `media` folder, a clashing name gets a number, and linked videos download there too. Removing a file asks first, then deletes its copy. The **Clips** tab lists finished clips: tick two or more and **Join in prompt** to make them one video, in the order you ticked them and the **Info** tab holds the campaign rules.                                                                                                                                                                                                                                                                                |
| **Preview** (center)        | The open file inside a 1080 × 1920 frame, with a safe zone overlay and a fill or fit switch.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Clipping prompt** (right) | Tell the clipping agent what to make. It finds the moments, cuts them to 9:16, burns in word captions, joins clips into one video and adds a hook title, push-in or fades when asked.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **Timeline** (bottom)       | The open file on a time ruler with three tracks. **Captions** shows what is said where after **Transcribe**. **Clips** shows the clips cut from the file: drag on the track to mark a new one, or drag a clip's edges to trim it, then send the range to the prompt. Edges snap to caption breaks, and Option drags freely.                                                                                                                                                                                                                                                                                                                                                                                    |

Keys: Space plays or pauses, Home and End jump to the start and end, the arrow keys step one frame at the chosen frame rate, and Shift with an arrow steps one second. On a focused range edge, the arrow keys move it a tenth of a second, or a second with Shift.

`npm run dev` first renames Electron's own dev app to Clipfora and gives it Clipfora's icon (`scripts/dev-app-name.ts`), so the menu bar, Dock and notifications say Clipfora while developing.

```bash
npm install        # install dependencies and the Electron binary
npm run dev        # run the app with hot reload
npm run build:mac  # package a macOS build into dist/
```

## The clipping agent

The prompt panel runs Claude Code on this Mac, on your own Claude login, inside `~/Movies/Clipfora`. Each message carries the campaign info and the imported files. It works inside the open reel: finished clips land in the reel's `clips/<source>/` with a `clips.json` the app reads, and its scratch files and fetched assets stay in the reel too.

Paste the campaign's whole brief into the **Info** tab. The agent turns it into a checklist and holds every clip to it, puts the disclosure on screen, fetches any footage, logos or sounds the brief links to, and writes a `.post.txt` next to each clip with the post caption, tags and what is left to check. What it knows about Content Rewards campaigns is `src/main/agent/skills/content-rewards/SKILL.md`, and it writes hook titles with the `hook-writer` skill from social-media-skills, under its MIT license. The app copies both to `~/Movies/Clipfora/skills`.

The agent may only run `ffmpeg`, `ffprobe`, `whisper-cli`, `yt-dlp`, `ls` and `mkdir`. Its instructions are `src/main/agent/guide.md`, which the app copies to `~/Movies/Clipfora/CLAUDE.md` before every message.

It needs these once:

```bash
npm install -g @anthropic-ai/claude-code && claude   # sign in when it asks
brew install yt-dlp whisper.cpp ffmpeg-full          # link import, speech to text, subtitle filters
mkdir -p ~/Movies/Clipfora/models
curl -L -o ~/Movies/Clipfora/models/ggml-base.en.bin \
  https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin
```

Transcribe on the timeline uses the same speech model, and the agent reuses that transcript instead of making its own. The speech model is English only. Every message uses your Claude plan, and a clip request takes many steps. The orange spark beside the timeline zoom shows how much of the plan is left: hover it for the 5-hour and weekly limits and about how many more agent requests fit, click it to check again. After every reply the chat says what that request used.

When a request finishes, the newest clip it made opens in the preview, and macOS shows a notification with Clipfora's icon: clips ready to watch, or the request failed. Exports notify too, and clicking that one shows the video in Finder. The agent runs on Opus at its default effort, as vfx Studio's chat does. The guide's usage rules keep each run lean: read files once, reuse the app's transcript, check one frame per clip and write no commentary between steps.

Before committing: `npm run format && npm run lint && npm run typecheck && npm test`.
