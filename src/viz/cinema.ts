import type { Note } from '../audio/score'
import type { Atom } from './reference-structures'

// Only presentation uses these offsets. Never write into an atom or the score.
export interface Presentation {
  spread: number
  sites: number
  camera: boolean
  mapping?: number[]
  transition?: number
  sound?: SoundFrame
}

// Smooth shared timing for both projected and flat reaction views.
export function reactionTween(progress: number) {
  const u = Math.min(1, Math.max(0, (progress - 0.08) / 0.82))
  return u * u * (3 - 2 * u)
}
export function bondVisibility(t: number, product: boolean) {
  return product ? Math.max(0, (t - 0.64) / 0.36) : Math.max(0, 1 - t / 0.36)
}

export interface SoundFrame {
  progress?: number
  time: number
  peak: number
  levels: Map<string, number>
}

// The two score phases meet at the product onset. This is an illustrative
// interpolation between recorded endpoints, not a simulated reaction path.
export function reactionProgress(time: number, productStart: number) {
  return Math.min(1, Math.max(0, 0.5 + (time - productStart) / productStart))
}

export function soundMeter() {
  let bins = new Uint8Array(0)
  return (time: number, active: Note[], analyser: AnalyserNode): SoundFrame => {
    if (bins.length !== analyser.frequencyBinCount)
      bins = new Uint8Array(analyser.frequencyBinCount)
    analyser.getByteFrequencyData(bins)
    const levels = new Map<string, number>()
    let peak = 0
    for (const { symbol, hz, gain, shell } of active) {
      const index = Math.round((hz * analyser.fftSize) / analyser.context.sampleRate)
      // Include the neighbouring bins when a note falls between FFT centres.
      const level = Math.max(bins[index - 1] ?? 0, bins[index] ?? 0, bins[index + 1] ?? 0) / 255
      const weight = level * Math.min(1, 0.68 + gain)
      const key = shell ? symbol + ':' + shell : symbol
      levels.set(key, Math.max(levels.get(key) ?? 0, weight))
      peak = Math.max(peak, weight)
    }
    return { time, levels, peak }
  }
}

export function siteMotion(a: Atom, i: number, frame?: SoundFrame) {
  if (!frame?.peak) return { x: 0, y: 0, z: 0, ring: 0 }
  const level =
    a.shell === 0
      ? frame.peak
      : (a.shell && frame.levels.get(a.el + ':' + a.shell)) || frame.levels.get(a.el) || 0
  const phase = frame.time * (20 + 2 * (i % 3)) + i * 2.4
  const amount = level * 0.85 + frame.peak * 0.28
  return {
    x: Math.sin(phase) * amount,
    y: Math.cos(phase * 0.8) * amount,
    z: Math.sin(phase * 0.67) * amount,
    ring: level * (0.7 + 0.3 * Math.cos(frame.time * 10)),
  }
}
