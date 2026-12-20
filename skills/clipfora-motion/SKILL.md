---

name: clipfora-motion
description: Adds energy to a vertical clip with a hook title in the first 3 seconds, a slow push-in and fades, and joins several clips into one video. Use whenever the user wants a hook, a title on screen, zoom, motion or transitions on a short video, says a clip feels flat or boring, or wants to combine, merge or compile clips.
license: MIT
---

# Clipfora motion

Add only what the user or the brief asks for. An effect nobody asked for is one more thing to undo.

Use relative paths without spaces, colons or brackets. `<length>` is the clip's length in seconds:

```bash
ffprobe -v error -show_entries format=duration -of csv=p=0 <clip>.mp4
```

## Hook title

Know what is said in the clip first, then write 6 words or fewer that give a reason to keep watching. The title adds to the first spoken line and never repeats it, and the clip must deliver what it promises.

| The clip says                     | Weak                | Better                        |
| --------------------------------- | ------------------- | ----------------------------- |
| "I cut back to two videos a week" | My posting schedule | Posting less doubled my views |
| "Hang a blanket behind you"       | Microphone tips     | The $0 studio sound trick     |

Draw it with the `clipfora-captions` script, where `\N` starts a new line of at most 18 characters. Make it together with the captions, in one subtitle file. For a clip that gets no captions, put `-` in place of the words file:

```bash
node <clipfora-captions folder>/scripts/captions.mjs - work/<clip>.ass --hook "Posting less\Ndoubled my views"
```

When that skill is not installed, it comes from `npx skills add alonzojoe/clipfora`.

## Push-in and fades

Join the filters you need with commas, in this order, with the subtitles last so the text stays still:

1. Push-in, 8% closer by the end: `scale=w='2*trunc(540*(1+0.08*t/<length>))':h=-2:eval=frame,crop=1080:1920`
2. Fade in and out: `fade=t=in:st=0:d=0.25,fade=t=out:st=<length minus 0.3>:d=0.3`
3. Text: `subtitles=work/<clip>.ass`, with an ffmpeg that has that filter, as `clipfora-captions` explains.

```bash
ffmpeg -y -i <clip>.mp4 -vf "<filters>" -af "afade=t=in:d=0.25,afade=t=out:st=<length minus 0.3>:d=0.3" \
  -c:v libx264 -crf 18 -preset veryfast -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 <clip>-motion.mp4
```

Leave out `-af` without fades, or when the clip has no sound. A clip that loops well is better without them.

Start from a clip with no text burned in. A push-in on a captioned clip would grow the captions too.

## Join clips

Every clip must be 1080x1920 and have sound. This evens out their frame and sample rates:

```bash
ffmpeg -y -i <a>.mp4 -i <b>.mp4 \
  -filter_complex "[0:v]fps=30,setsar=1[v0];[1:v]fps=30,setsar=1[v1];[0:a]aresample=48000[a0];[1:a]aresample=48000[a1];[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]" \
  -map "[v]" -map "[a]" -c:v libx264 -crf 18 -preset veryfast -pix_fmt yuv420p -c:a aac -b:a 192k -ar 48000 <joined>.mp4
```

For more clips, add each one's input and its `fps`, `setsar` and `aresample` parts, and raise `n`.

## Check

Look at one frame in the first 3 seconds and one near the end: the title is inside the picture, clear of the face, and the push-in has not cropped anything important.
