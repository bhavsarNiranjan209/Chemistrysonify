import type { Note } from '../audio/score'
import { bondStretch, type SoundFrame } from './cinema.ts'

export function exportSize(orientation: string, short: number) {
  const long = (short * 16) / 9
  return {
    width: orientation === 'landscape' ? long : short,
    height: orientation === 'portrait' ? long : short,
    bitrate: short === 1080 ? 14_000_000 : 8_000_000,
  }
}

// Each side gets its own interval, so the first product always enters on its chord.
export function speciesIndex(
  time: number,
  onset: number,
  end: number,
  left: number,
  right: number,
) {
  const product = time >= onset
  const u = product ? (time - onset) / (end - onset) : time / onset
  const count = product ? right : left
  return (product ? left : 0) + Math.min(count - 1, Math.floor(u * count))
}

// Measure a short window of the actual offline mix. Frame time is independent
// of encoder speed and the browser's animation and foreground clocks.
export function soundAt(score: Note[], audio: AudioBuffer, time: number): SoundFrame {
  const samples = audio.getChannelData(0)
  const start = Math.floor(time * audio.sampleRate)
  const stop = Math.min(samples.length, start + Math.round(audio.sampleRate / 30))
  let peak = 0
  for (let i = start; i < stop; i++) peak = Math.max(peak, Math.abs(samples[i]))
  peak = Math.min(1, Math.sqrt(peak * 2.5))
  const levels = new Map<string, number>()
  for (const note of score) {
    if (time >= note.start && time < note.start + note.duration) {
      const level = peak * Math.min(1, 0.68 + note.gain)
      levels.set(note.symbol, Math.max(levels.get(note.symbol) ?? 0, level))
    }
  }
  return { time, peak, levels, stretch: bondStretch(time, score) }
}
