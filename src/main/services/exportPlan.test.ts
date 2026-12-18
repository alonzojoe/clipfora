import { expect, test } from 'vitest'
import {
  encodeArgs,
  exportsFor,
  measureArgs,
  outputName,
  parseLoudness,
  progressPercent,
  videoFilter
} from './exportPlan'

// what `ffmpeg … -af loudnorm=…:print_format=json -f null -` prints after a speech track (captured from a real run)
const SPEECH = `[Parsed_loudnorm_0 @ 0x782c5ca80] 
{
	"input_i" : "-19.24",
	"input_tp" : "-2.04",
	"input_lra" : "1.80",
	"input_thresh" : "-29.56",
	"output_i" : "-14.93",
	"output_tp" : "-1.50",
	"output_lra" : "1.30",
	"output_thresh" : "-25.16",
	"normalization_type" : "dynamic",
	"target_offset" : "0.93"
}
[out#0/null @ 0x782c5c300] video:0KiB audio:11327KiB`

test('fill frame crops the centre to 1080 by 1920 at the chosen rate', () => {
  expect(videoFilter(true, 60)).toBe(
    'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=60,setsar=1'
  )
})

test('fit frame keeps the whole picture inside black bars', () => {
  expect(videoFilter(false, 30)).toBe(
    'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=black,fps=30,setsar=1'
  )
})

test('the loudness measurement is read from ffmpeg output', () => {
  expect(parseLoudness(SPEECH)).toEqual({
    i: '-19.24',
    tp: '-2.04',
    lra: '1.80',
    thresh: '-29.56',
    offset: '0.93'
  })
})

test('silence or missing numbers give no measurement', () => {
  const silent = SPEECH.replace('"-19.24"', '"-inf"').replace('"0.93"', '"inf"')
  expect(parseLoudness(silent)).toBeNull()
  expect(parseLoudness('no json here')).toBeNull()
})

test('a measured track is balanced to -14 LUFS in a second pass', () => {
  const args = encodeArgs({
    input: '/in.mp4',
    output: '/out.part.mp4',
    fill: true,
    fps: 120,
    audio: true,
    loudness: { i: '-19.24', tp: '-2.04', lra: '1.80', thresh: '-29.56', offset: '0.93' }
  })
  expect(args.slice(0, 3)).toEqual(['-y', '-i', '/in.mp4'])
  expect(args.at(-1)).toBe('/out.part.mp4')
  expect(args).toContain('-progress')
  expect(args.join(' ')).toContain('fps=120')
  expect(args.join(' ')).toContain(
    'loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=-19.24:measured_TP=-2.04:measured_LRA=1.80:measured_thresh=-29.56:offset=0.93:linear=true'
  )
  expect(args.join(' ')).toContain('-c:a aac -b:a 160k -ar 48000')
  expect(args.join(' ')).toContain('-movflags +faststart')
  expect(args.join(' ')).toContain(
    '-map_metadata -1 -map_chapters -1 -sn -dn -fflags +bitexact -flags:a +bitexact -bsf:v filter_units=remove_types=6'
  )
})

test('a track that could not be measured is kept as it is, and no track means no audio', () => {
  const kept = encodeArgs({
    input: 'a',
    output: 'b',
    fill: true,
    fps: 30,
    audio: true,
    loudness: null
  }).join(' ')
  expect(kept).not.toContain('loudnorm')
  expect(kept).toContain('-c:a aac')
  const none = encodeArgs({
    input: 'a',
    output: 'b',
    fill: true,
    fps: 30,
    audio: false,
    loudness: null
  })
  expect(none).toContain('-an')
  expect(none.join(' ')).not.toContain('-c:a')
})

test('progress is the share of the duration ffmpeg has written', () => {
  expect(progressPercent('frame=30\nout_time_us=8000000\nspeed=9x\n', 32)).toBe(25)
  expect(progressPercent('out_time_us=40000000\n', 32)).toBe(100)
  expect(progressPercent('frame=30\nspeed=9x\n', 32)).toBeNull()
  expect(progressPercent('out_time_us=N/A\n', 32)).toBeNull()
  expect(progressPercent('out_time_us=1000000\n', 0)).toBeNull()
})

test('an export is named after its source in kebab case', () => {
  expect(outputName('01-posting-daily.mp4')).toBe('01-posting-daily-final-edit.mp4')
  expect(outputName('GTA 6： Night Drive & Chase (4K) [IuHt5BkE7TA].mp4')).toBe(
    'gta-6-night-drive-chase-4k-final-edit.mp4'
  )
  expect(outputName('—.mov')).toBe('clip-final-edit.mp4')
})

test('export renders the open clip, the newest clips of the open video, or the video itself', () => {
  const clips = [1, 2, 3, 4].map((n) => ({ path: `/clips/0${n}.mp4`, source: '/media/long.mp4' }))
  const other = { path: '/clips/joined.mp4', source: '' }
  expect(exportsFor('/clips/02.mp4', clips, 3)).toEqual(['/clips/02.mp4'])
  expect(exportsFor('/media/long.mp4', [...clips, other], 3)).toEqual([
    '/clips/02.mp4',
    '/clips/03.mp4',
    '/clips/04.mp4'
  ])
  expect(exportsFor('/media/long.mp4', clips, 1)).toEqual(['/clips/04.mp4'])
  expect(exportsFor('/media/fresh.mp4', clips, 5)).toEqual(['/media/fresh.mp4'])
})

test('a music layer is measured and balanced together with the clip', () => {
  const mix = { inputs: ['-ss', '3', '-i', '/song.mp3'], filter: '[0:a][1:a]amix[out]' }
  const measure = measureArgs('/in.mp4', mix).join(' ')
  expect(measure).toContain('-i /in.mp4 -ss 3 -i /song.mp3')
  expect(measure).toContain('amix[out];[out]loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json[a]')
  const loudness = { i: '-19', tp: '-2', lra: '1', thresh: '-29', offset: '0.9' }
  const encode = encodeArgs({
    input: '/in.mp4',
    output: '/out.mp4',
    fill: true,
    fps: 30,
    audio: true,
    loudness,
    mix
  }).join(' ')
  expect(encode).toContain('-i /in.mp4 -ss 3 -i /song.mp3')
  expect(encode).toContain('amix[out];[out]loudnorm=I=-14')
  expect(encode).toContain('-map 0:v:0 -map [a]')
  expect(encode).not.toContain('-af')
})
