---

name: clipfora-export
description: Finishes a vertical clip for posting - mixes in background music that gets quieter under speech, adds a voiceover at a chosen moment, and sets the loudness to -14 LUFS at 1080x1920. Use whenever the user wants music or a voiceover on a short video, says the sound is too quiet, too loud or uneven, or asks to export a clip for TikTok, Reels or Shorts.
license: MIT
---

# Clipfora export

The last step, once the picture and captions are done. Use relative paths without spaces. `<clip>` is the clip's name without `.mp4`. `<length>` is the clip's length in seconds:

```bash
ffprobe -v error -show_entries format=duration:stream=codec_type,width,height -of compact <clip>.mp4
```

Use only music the user may use. Campaign briefs often ban outside songs, and a song that is free in one app may be muted in another.

## 1. Mix the sound

Pick the one case that fits. Each makes `work/<clip>-mix.wav`, exactly as long as the clip. Run `mkdir -p work` first.

**The clip's own sound only:**

```bash
ffmpeg -y -i <clip>.mp4 -vn -ar 48000 -ac 2 work/<clip>-mix.wav
```

**Music under the clip's sound.** The music repeats if it is short, drops while someone speaks, and fades out at the end. `volume=0.3` is a good start:

```bash
ffmpeg -y -i <clip>.mp4 -stream_loop -1 -i <song> -filter_complex "\
[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=0:<length>,asplit[voice][key];\
[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:<length>,volume=0.3[song];\
[song][key]sidechaincompress=threshold=0.03:ratio=4:attack=40:release=500,afade=t=out:st=<length minus 2>:d=2[bed];\
[voice][bed]amix=inputs=2:duration=first:normalize=0[out]" -map "[out]" work/<clip>-mix.wav
```

To start later in the song, put `-ss <seconds>` before `-stream_loop`.

**A voiceover.** It comes from a file the user has, starting `<ms>` milliseconds into the clip:

```bash
ffmpeg -y -i <clip>.mp4 -i <voice> -filter_complex "\
[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[clip];\
[1:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,adelay=<ms>:all=1[line];\
[clip][line]amix=inputs=2:duration=longest:normalize=0,apad,atrim=0:<length>[out]" -map "[out]" work/<clip>-mix.wav
```

**Both:** make the voiceover mix first as `work/<clip>-speech.wav`. Then run the music command with `-i work/<clip>-speech.wav` in place of the clip, so the music drops under the voiceover too.

**A clip with no sound:** add silence first, then use any case above on the result:

```bash
ffmpeg -y -i <clip>.mp4 -f lavfi -i anullsrc=r=48000:cl=stereo -map 0:v -map 1:a -shortest -c:v copy -c:a aac work/<clip>-silent.mp4
```

## 2. Measure, then set the loudness

-14 LUFS is close to what the big apps play at, so the clip is neither turned down nor quieter than the one before it. Measuring first makes the result land on it:

```bash
ffmpeg -hide_banner -i work/<clip>-mix.wav -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null -
```

Put the five numbers it prints into the final encode:

```bash
ffmpeg -y -i <clip>.mp4 -i work/<clip>-mix.wav -map 0:v -map 1:a \
  -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1" \
  -af "loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=<input_i>:measured_TP=<input_tp>:measured_LRA=<input_lra>:measured_thresh=<input_thresh>:offset=<target_offset>:linear=true" \
  -c:v libx264 -crf 18 -preset medium -pix_fmt yuv420p -c:a aac -b:a 160k -ar 48000 -movflags +faststart <clip>-final.mp4
```

When `input_i` is `-inf` the clip is silent: leave out `-af`.

## 3. Check

```bash
ffmpeg -hide_banner -i <clip>-final.mp4 -af ebur128 -f null - 2>&1 | grep "I:" | tail -1
```

It should read within 1 of -14. Quiet speech with loud peaks gets its peaks evened out to reach that; when it sounds squashed, use `I=-16` in both commands. Then ask the user to listen once: the numbers cannot tell whether the song suits the clip or covers a word.
