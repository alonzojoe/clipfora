/** A voiceover's sound as the timeline draws it: its loudest sample per 10 ms, and its length in seconds. */
export type Wave = { peaks: Float32Array; rate: number; seconds: number }

const RATE = 100
// a voiceover's audio never changes once made, so its URL is enough of a key
const cache = new Map<string, Promise<Wave | null>>()

/** Decode the audio at `url` once and keep its peaks, as vfx Studio does. Null when it cannot be read. */
export function waveOf(url: string): Promise<Wave | null> {
  let p = cache.get(url)
  if (!p) {
    const ctx = new OfflineAudioContext(1, 1, 44100)
    p = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((buf) => {
        const data = buf.getChannelData(0)
        const step = Math.max(1, Math.floor(buf.sampleRate / RATE))
        const peaks = new Float32Array(Math.ceil(data.length / step))
        for (let i = 0; i < peaks.length; i++) {
          let m = 0
          for (let j = i * step, end = Math.min(data.length, j + step); j < end; j++)
            m = Math.max(m, Math.abs(data[j]))
          peaks[i] = m
        }
        return { peaks, rate: RATE, seconds: buf.duration }
      })
      .catch(() => {
        cache.delete(url)
        return null
      })
    cache.set(url, p)
  }
  return p
}
