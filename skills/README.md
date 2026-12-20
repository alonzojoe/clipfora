# Clipfora skills

Five skills that teach a coding agent, such as Claude Code, to clip the way Clipfora does. They work without the app, on your own computer, with free tools.

| Skill                                           | What it does                                                                     |
| ----------------------------------------------- | -------------------------------------------------------------------------------- |
| [clipfora-clips](clipfora-clips/SKILL.md)       | Finds the best moments in a long video and cuts them to 9:16                     |
| [clipfora-captions](clipfora-captions/SKILL.md) | Burns in word-timed captions                                                     |
| [clipfora-motion](clipfora-motion/SKILL.md)     | Adds a hook title, a push-in or fades, and joins clips                           |
| [clipfora-campaign](clipfora-campaign/SKILL.md) | Turns a campaign brief into a checklist, checks the clip and writes the post kit |
| [clipfora-export](clipfora-export/SKILL.md)     | Mixes music and voiceover, and sets the loudness to -14 LUFS                     |

## Install

```bash
npx skills add https://github.com/alonzojoe/clipfora/tree/main/skills
```

Or copy the folders into `~/.claude/skills`. Install all five: clips hands over to the others.

On a Mac, the tools they use come from `brew install ffmpeg ffmpeg-full whisper-cpp yt-dlp node`. The first transcription needs a speech model of about 150 MB, and the skills say how to get it.

## Try it

> Make 3 clips from podcast.mp4 with captions.

> Here is the campaign brief. Cut one clip that fits it and write the post kit.

Use only videos and music you own or are allowed to use.

## License

The skills in this folder are under the [MIT license](LICENSE). It does not cover the rest of the repository.
