---

name: clipfora-captions
description: Burns word-timed captions into a vertical video, in the bold uppercase style of TikTok, Reels and Shorts, with one word of each caption in an accent colour. Transcribes offline with whisper.cpp. Use whenever the user wants captions, subtitles or on-screen words on a short video, even if they only say "add text" or "make it work without sound".
license: MIT
---

# Clipfora captions

Adds captions to one finished 1080x1920 clip. Caption the final cut, not the long video it came from: timings made from the clip itself are exact.

`<clip>` is the clip's path without `.mp4`. Coming from `clipfora-clips`, stay in that video's folder, where the cut is `work/<clip>-cut.mp4`, and keep the captioned file in `work/` too.

Use relative paths without spaces, colons or brackets, because the subtitle filter breaks on them. Copy the clip to such a name first if needed. `<skill>` is the folder of this file.

## 1. Find an ffmpeg that can draw text

```bash
for f in ffmpeg /opt/homebrew/opt/ffmpeg-full/bin/ffmpeg /usr/local/opt/ffmpeg-full/bin/ffmpeg; do "$f" -hide_banner -filters 2>/dev/null | grep -q " subtitles " && echo "$f" && break; done
```

Use the path it prints as `<ffmpeg>` below. When it prints nothing, this ffmpeg was built without subtitles, as Homebrew's standard one is: on a Mac, `brew install ffmpeg-full` adds one beside it.

Also needed: Node 18 or newer, `whisper-cli` (`brew install whisper-cpp`) and a speech model:

```bash
mkdir -p ~/.cache/whisper
curl -L --fail -o ~/.cache/whisper/ggml-base.en.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin
```

For another language use `ggml-base.bin` from the same place, and that language's code after `-l`.

## 2. Time every word

```bash
mkdir -p work
ffmpeg -y -i <clip>.mp4 -vn -ar 16000 -ac 1 -c:a pcm_s16le work/<clip>.wav
whisper-cli -m ~/.cache/whisper/ggml-base.en.bin -f work/<clip>.wav -l en -np -ml 1 -sow -oj -of work/<clip>-words
```

Read `work/<clip>-words.json` and correct the `text` of misheard names, brands and numbers. Viewers notice a wrong name first. Leave the `offsets` alone.

## 3. Make the subtitle file

```bash
node <skill>/scripts/captions.mjs work/<clip>-words.json work/<clip>.ass --accent 00D4FF
```

It groups up to 4 words, starts a new caption at punctuation or a pause, and colours the longest word, which is only a guess at the one that matters. Options:

- `--accent RRGGBB`: the brand's colour. Pick one that reads on the footage.
- `--pop`: each caption grows in slightly, for an energetic clip.
- `--hook "First line\NSecond line"`: a title for the first 3 seconds, at most 18 characters per line.
- `--disclosure "#ad"`: a paid label for the first 3 seconds.

Read the `.ass` file once and move the colour where a small word got it. The style is in there too. Captions sit above the bottom 350 px, which the apps cover with their own buttons. Emoji come out as empty boxes, so keep them for the post's text.

## 4. Burn them in

```bash
<ffmpeg> -y -i <clip>.mp4 -vf "subtitles=work/<clip>.ass" -c:v libx264 -crf 18 -preset veryfast -pix_fmt yuv420p -c:a copy <clip>-captioned.mp4
<ffmpeg> -y -ss <a time with a caption> -i <clip>-captioned.mp4 -frames:v 1 work/<clip>-frame.jpg
```

Look at the frame: the words are inside the picture, readable, and not over the speaker's face. To move them, change `MarginV` in the `Caption` style, where a larger number is higher.
