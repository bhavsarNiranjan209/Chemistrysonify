import { createVoice } from './instruments.ts'
export { exportMidi } from './export-midi.ts'

import type { Note } from './score.ts'
import { limiterCurve } from './curve.ts'
type PlaybackOptions = { volume?: number; instrument?: string; loop?: boolean }
interface Playback {
  context: AudioContext
  score: Note[]
  options: PlaybackOptions
  onEnd?: () => void
  gate: GainNode
  start: number
  length: number
  sources: AudioScheduledSourceNode[]
}
const browser = globalThis as typeof globalThis & {
  webkitAudioContext?: typeof AudioContext
  webkitOfflineAudioContext?: typeof OfflineAudioContext
}
let context: AudioContext | undefined
let liveBus: ReturnType<typeof bus> | undefined
let active: Playback | null
let generation = 0
let preferredVolume = 0.6
const durationOf = (score: Note[]) => Math.max(...score.map((e) => e.start + e.duration))
const normalizedVolume = (value: number) =>
  Number.isFinite(Number(value)) ? Math.max(0, Math.min(1, Number(value))) : 0.6

function bus(ctx: BaseAudioContext, volume: number, analyse: boolean) {
  const input = ctx.createGain()
  input.gain.value = normalizedVolume(volume)
  const compressor = ctx.createDynamicsCompressor()
  compressor.threshold.value = -7
  compressor.knee.value = 4
  compressor.ratio.value = 16
  compressor.attack.value = 0.003
  compressor.release.value = 0.09
  // A bounded transfer function catches instantaneous transients before the compressor responds.
  const limiter = ctx.createWaveShaper()
  limiter.curve = limiterCurve()
  input.connect(compressor).connect(limiter)
  let analyser = null
  if (analyse) {
    analyser = ctx.createAnalyser()
    analyser.fftSize = 512
    analyser.smoothingTimeConstant = 0.75
    limiter.connect(analyser).connect(ctx.destination)
  } else limiter.connect(ctx.destination)
  return { input, analyser }
}

function schedule(
  ctx: BaseAudioContext,
  destination: AudioNode,
  score: Note[],
  instrument: string | undefined,
  at: number,
) {
  const sources = []
  for (const event of score)
    sources.push(...createVoice(ctx, destination, event, instrument, at + event.start))
  return sources
}

function startPass(run: Playback) {
  const { context } = run
  run.start = context.currentTime + 0.015
  run.sources = schedule(context, run.gate, run.score, run.options.instrument, run.start)
  // A silent, scheduled source uses the audio clock for completion and pauses with the context.
  const end = context.createBufferSource()
  end.buffer = context.createBuffer(1, 1, context.sampleRate)
  end.connect(run.gate)
  end.onended = () => {
    if (active !== run) return
    if (run.options.loop) startPass(run)
    else {
      stop()
      run.onEnd?.()
    }
  }
  end.start(run.start + run.length + 0.008)
  run.sources.push(end)
}

export async function play(score: Note[], options: PlaybackOptions = {}, onEnd?: () => void) {
  stop()
  if (!score?.length) throw new Error('There are no playable notes for this selection.')
  const current = generation
  if (!context) {
    const Audio = globalThis.AudioContext ?? browser.webkitAudioContext
    if (!Audio) throw new Error('Audio playback is unavailable in this browser.')
    context = new Audio()
    liveBus = bus(context, preferredVolume, true)
  }
  await context.resume()
  if (current !== generation) return
  setVolume(options.volume ?? preferredVolume)
  const gate = context.createGain()
  gate.connect(liveBus!.input)
  active = {
    context,
    score,
    options,
    onEnd,
    gate,
    start: 0,
    length: durationOf(score),
    sources: [],
  }
  startPass(active)
}

export async function pause() {
  if (active) await active.context.suspend()
}
export async function resume() {
  if (active) await active.context.resume()
}

export function stop() {
  generation++
  const run = active
  active = null
  if (!run) return
  run.gate.disconnect()
  for (const node of run.sources) {
    node.onended = null
    node.stop()
    node.disconnect()
  }
}

export function position() {
  return active
    ? Math.max(0, Math.min(active.length, active.context.currentTime - active.start))
    : 0
}

export function getAnalyser() {
  return liveBus?.analyser ?? null
}

export function setVolume(volume: number) {
  preferredVolume = normalizedVolume(volume)
  if (liveBus && context)
    liveBus.input.gain.setTargetAtTime(preferredVolume, context.currentTime, 0.008)
}

export async function renderScore(score: Note[], options: PlaybackOptions = {}, rate = 44100) {
  if (!score.length) throw new Error('Choose a playable score before exporting audio.')
  const Offline = globalThis.OfflineAudioContext ?? browser.webkitOfflineAudioContext
  if (!Offline) throw new Error('Offline audio export is unavailable in this browser.')
  const offline = new Offline(1, Math.ceil((durationOf(score) + 0.035) * rate), rate)
  const mix = bus(offline, options.volume ?? preferredVolume, false)
  schedule(offline, mix.input, score, options.instrument, 0)
  return offline.startRendering()
}

export async function exportWav(score: Note[], options: PlaybackOptions = {}) {
  const rendered = await renderScore(score, options)
  const rate = rendered.sampleRate
  const samples = rendered.getChannelData(0)
  const data = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(data)
  const tag = (offset: number, label: string) =>
    [...label].forEach((letter, index) => view.setUint8(offset + index, letter.charCodeAt(0)))
  tag(0, 'RIFF')
  view.setUint32(4, data.byteLength - 8, true)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  tag(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(44 + 2 * i, Math.round(value * (value < 0 ? 32768 : 32767)), true)
  }
  return new Blob([data], { type: 'audio/wav' })
}
