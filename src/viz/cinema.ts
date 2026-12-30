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
  stretch: number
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
    for (const { symbol, hz, gain } of active) {
      const index = Math.round((hz * analyser.fftSize) / analyser.context.sampleRate)
      // Include the neighbouring bins when a note falls between FFT centres.
      const level = Math.max(bins[index - 1] ?? 0, bins[index] ?? 0, bins[index + 1] ?? 0) / 255
      const weight = level * Math.min(1, 0.68 + gain)
      levels.set(symbol, Math.max(levels.get(symbol) ?? 0, weight))
      peak = Math.max(peak, weight)
    }
    return { time, levels, peak, stretch: bondStretch(time, active) }
  }
}

// Illustrative strain, shared by every bond. Use the note clock rather than
// individual FFT bins or sample peaks, which can change abruptly between frames.
function ramp(seconds: number) {
  const u = Math.min(1, Math.max(0, seconds / 0.22))
  return u * u * (3 - 2 * u)
}

export function bondStretch(time: number, notes: Note[]) {
  let envelope = 0
  for (const { start, duration } of notes) {
    const age = time - start
    if (age <= 0 || age >= duration) continue
    envelope = Math.max(envelope, ramp(age) * ramp(duration - age))
  }
  // At most 0.6% strain, even for a chord. Short notes ease in and out.
  return envelope * 0.006 * Math.sin(2 * Math.PI * 1.1 * time)
}

// Keep the audio level on the highlight, independent of atom coordinates.
export function siteHighlight(a: Atom, frame?: SoundFrame) {
  return frame?.levels.get(a.el) ?? 0
}
