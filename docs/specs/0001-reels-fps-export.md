# 0001 · Reels, frame rate and Export

Status: built · 2026-12-01 · issues #10 to #15

Clipfora gets reels like vfx Studio: every reel is a folder that holds its own imports, clips and exports. The title bar gets a reel picker with **New reel** beside the logo, a frame rate switch, and **Export** in place of **Import**. Export renders the clip open in the preview into the reel's `output/` folder at the chosen frame rate, and **Clean up** then clears the reel's heavy leftovers.

## Decisions

| Question            | Decision                                                                                                                                                            |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What Export renders | The item open in the preview: a finished clip, or a source video cut to 9:16. One click, one file.                                                                  |
| Frame rates         | 30, 60 and 120. Saved across restarts, 30 by default.                                                                                                               |
| Imported files      | Copied into the reel's `media/` folder, like vfx. Videos fetched from a link download there too.                                                                    |
| Where reels live    | `~/Movies/Clipfora/reels/<reel>/`, next to the agent's guide, skills and speech model.                                                                              |
| Reel names          | `new-reel`, then `new-reel-2` and so on, as in vfx.                                                                                                                 |
| Cleanup             | After an export, **Clean up** deletes the reel's copied sources, transcripts, campaign assets and the agent's scratch files. Clips and exports stay. It asks first. |

## Reel folders

```
~/Movies/Clipfora/
├── CLAUDE.md, skills/, models/          the agent's guide, skills and speech model (shared)
└── reels/
    └── <reel>/
        ├── reel.json        imported files, campaign brief, prompt draft
        ├── media/           every imported, dropped or linked file (copies)
        ├── transcripts/     one SRT per imported file, by its id
        ├── assets/          footage, logos and sounds the campaign brief links to
        ├── clips/<source>/  the agent's clips, clips.json, transcript.srt, .post.txt kits
        ├── work/            the agent's scratch: audio, cuts, subtitle files, test frames
        └── output/          exports
```

- `reel.json` replaces today's global `workspace.json`: each reel keeps its own files, brief and prompt.
- A copied file keeps its name; a name already taken gets `-2`, `-3` and so on, never overwriting.
- Removing a file from the reel deletes its copy in `media/` and its transcript, after a confirm.
- The open reel is saved in `settings.json` as `reel`, so the app reopens it.

## Title bar

Left to right:

1. Traffic lights, logo, **Clipfora**.
2. **Reel picker**: the open reel's name with a chevron. Its menu lists every reel, the one changed last first as in vfx, with how many clips and exports each has, and a **New reel** item at the top.
3. **New reel** button: creates the next `new-reel` folder and opens it.
4. Space.
5. The **9:16 · 1080 × 1920** badge, moved here from beside the logo.
6. Theme switch.
7. **Frame rate switch**: 30 · 60 · 120.
8. **Export** in the primary colour, where **Import** is today. Importing stays in the left panel: drop zone, **Browse** and the link field.

## Frame rate switch

- A three-way switch like the theme switch, saved as `fps` in `settings.json`.
- It sets the frame rate of Export and the step of the arrow keys, which is one frame.
- Tooltip: "Export frame rate. TikTok, Reels and Shorts play at most 60 fps; a 30 fps clip exported at 120 repeats frames."
- Disabled while an export runs.

## Export

Export renders the item open in the preview into `output/<item>-<fps>fps.mp4`. Exporting again at the same rate replaces that file.

What it does, in one ffmpeg run after a loudness measurement:

1. **Picture**: a finished clip is already 1080 × 1920. A source video is cut to 9:16 the way the preview shows it: **Fill frame** on crops the centre, off fits it inside black bars.
2. **Frame rate**: `fps=<rate>`. Going up repeats frames; going down drops them.
3. **Encode**: H.264, CRF 20, `veryfast`, `yuv420p`, `+faststart`.
4. **Loudness**: two-pass `loudnorm` to −14 LUFS and −1.5 dBTP, AAC 160 kbit/s at 48 kHz, as vfx's `render.sh` does. A file with no audio skips it.

While it runs, the Export button shows the percent, read from ffmpeg's `-progress` output against the duration, and a stop button. When it ends, a line under the title bar says where the file is, with **Show in Finder**; on failure it shows ffmpeg's last error line.

Export is disabled when nothing is open, for images and audio files, and while another export runs.

## Clean up

A finished reel still holds a copy of every long source, which can be gigabytes. Once an export is done, the done line offers **Clean up reel**.

- It first shows what it will delete and the space that frees: `media/`, `transcripts/`, `assets/` and `work/`.
- A confirm in the main process does the deleting, so the window cannot delete anything by itself.
- It waits while an export, transcription, download, copy or agent run is still going, since those use the folders it empties.
- `clips/`, `output/` and `reel.json`, the brief and prompt, stay. The deleted files drop out of the reel's file list.
- New clips from the same source need it imported again.

## Clipping agent

- The agent keeps running in `~/Movies/Clipfora`, where its guide and skills are.
- The brief gains a line naming the open reel's folder. The guide's paths change from `clips/`, `assets/`, `work/` to `<reel>/clips/`, `<reel>/assets/`, `<reel>/work/`, and joined videos go to `<reel>/clips/joined/`.
- The app reads clips from the open reel's `clips/` only, so each reel shows its own clips.

## Today's imports and clips

Everything so far is test data, so the first launch after this change starts with an empty `new-reel`. The old `workspace.json` is ignored and nothing on disk is moved or deleted.

## Build plan

Each step is one small commit and is checked before the next. Main process first, then the window, then the agent.

1. Shared types: `Reel`, `ReelSummary`, `Fps`, `ExportEvent`.
2. Reel store: list, create, open, `reel.json` read and write, with tests for naming and paths.
3. Copy imports into `media/`, with a test for name clashes.
4. Point link downloads at `media/` and transcripts at `transcripts/`.
5. Read clips from the open reel.
6. Save the open reel and the frame rate in `settings.json`.
7. IPC and preload for reels, frame rate and export.
8. Export service: the ffmpeg command, progress and errors, with tests for the command and the progress parser.
9. Hooks: `useReels`, `useFps`, `useExport`.
10. Reel picker and **New reel** in the title bar.
11. Badge, frame rate switch and **Export** on the right.
12. Export progress and the done line with **Show in Finder**.
13. Arrow keys step one frame at the chosen rate.
14. Agent: reel folder in the brief, reel paths in the guide.
15. Clean up: plan and delete, with a test for what it keeps.
16. README and CLAUDE.md.

Tested in the running app: create two reels and switch between them, import and drop into each, export a clip and a source at 30, 60 and 120 fps, and check each file with ffprobe for size, rate and loudness.

## Risks and open questions

- **Disk space**: copying a 2-hour source makes a second copy of several gigabytes. Decided: a copy must leave 1 GB free, else it is refused with a dialog; there is no size cap.
- **Renaming and deleting reels**: not in this change. vfx renames through its chat; Clipfora could rename from the picker later.
- **120 fps**: the platforms play 60 at most, so 120 only grows the file. It stays because it was asked for.
- **Long exports**: a source exported whole can take minutes. The stop button ends the ffmpeg process group.
