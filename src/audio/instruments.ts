import type { Note } from './score.ts'
interface Patch {
  parts: [OscillatorType, number, number][]
  attack: number
  sustain: number
  noise?: number
}
const patches: Record<string, Patch> = {
  sine: { parts: [['sine', 1, 1]], attack: 0.018, sustain: 0.9 },
  triangle: { parts: [['triangle', 1, 1]], attack: 0.018, sustain: 0.9 },
  sawtooth: { parts: [['sawtooth', 1, 1]], attack: 0.018, sustain: 0.85 },
  square: { parts: [['square', 1, 1]], attack: 0.018, sustain: 0.8 },
  piano: {
    parts: [
      ['sine', 1, 0.64],
      ['sine', 2, 0.23],
      ['sine', 3.005, 0.09],
      ['sine', 4.013, 0.04],
    ],
    attack: 0.006,
    sustain: 0.13,
  },
  pluck: {
    parts: [
      ['triangle', 1, 0.84],
      ['sine', 2, 0.12],
    ],
    attack: 0.004,
    sustain: 0.025,
    noise: 0.04,
  },
  bell: {
    parts: [
      ['sine', 1, 0.64],
      ['sine', 2.71, 0.22],
      ['sine', 4.07, 0.1],
      ['sine', 5.18, 0.04],
    ],
    attack: 0.006,
    sustain: 0.045,
  },
  pad: {
    parts: [
      ['triangle', 0.997, 0.31],
      ['triangle', 1.003, 0.31],
      ['sine', 1, 0.3],
      ['sine', 2, 0.08],
    ],
    attack: 0.32,
    sustain: 0.82,
  },
}

function patchFor(instrument?: string) {
  const name = String(instrument ?? 'sine').toLowerCase()
  return patches[name === 'piano-style' ? 'piano' : name] ?? patches.sine
}

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>()
function pluckNoise(context: BaseAudioContext) {
  const cached = noiseBuffers.get(context)
  if (cached) return cached
  const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.025), context.sampleRate)
  const samples = buffer.getChannelData(0)
  let seed = 0x25bd9107
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    samples[i] = ((2 * seed) / 0x100000000 - 1) * (1 - i / samples.length) ** 2
  }
  noiseBuffers.set(context, buffer)
  return buffer
}

export function createVoice(
  context: BaseAudioContext,
  output: AudioNode,
  event: Note,
  instrument: string | undefined,
  at: number,
) {
  const patch = patchFor(instrument)
  const tone = context.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = Math.min(context.sampleRate * 0.45, event.cutoff)
  tone.Q.value = 0.65
  const envelope = context.createGain()
  const end = at + event.duration
  const attack = Math.min(event.duration * 0.22, patch.attack)
  const release = Math.min(event.duration * 0.3, instrument === 'pad' ? 0.22 : 0.08)
  envelope.gain.setValueAtTime(0, at)
  envelope.gain.linearRampToValueAtTime(event.gain, at + attack)
  envelope.gain.exponentialRampToValueAtTime(
    Math.max(0.000001, event.gain * patch.sustain),
    end - release,
  )
  envelope.gain.linearRampToValueAtTime(0, end)
  tone.connect(envelope).connect(output)

  const sources: AudioScheduledSourceNode[] = []
  const connect = (source: AudioScheduledSourceNode, weight: number) => {
    const level = context.createGain()
    level.gain.value = weight
    source.connect(level).connect(tone)
    source.start(at)
    source.stop(end)
    sources.push(source)
  }
  for (const [waveform, ratio, amplitude] of patch.parts) {
    const hz = event.hz * ratio
    if (hz >= context.sampleRate * 0.45) continue
    const oscillator = context.createOscillator()
    oscillator.type = waveform
    oscillator.frequency.value = hz
    connect(oscillator, amplitude)
  }
  if (patch.noise) {
    const noise = context.createBufferSource()
    noise.buffer = pluckNoise(context)
    connect(noise, patch.noise)
  }
  return sources
}
