import { createVoice } from '../audio/instruments'
import { noteName, type Note } from '../audio/score'
import type { Atom } from '../viz/reference-structures'

// A preview must never resume a paused score or replace the transport's scheduled voices.
export function atomPreview(settings: () => { score: Note[]; instrument: string; volume: number }) {
  let context: AudioContext | undefined
  let output: GainNode | undefined
  let releaseTimer = 0

  function stop() {
    if (!context || !output) return
    const gate = output
    output = undefined
    gate.gain.setTargetAtTime(0, context.currentTime, 0.004)
    window.setTimeout(() => gate.disconnect(), 30)
  }

  function release() {
    stop()
    void context?.close()
    context = undefined
  }
  window.addEventListener('pagehide', release)

  async function play(note: Note, instrument: string, volume: number, label: HTMLElement) {
    try {
      context ??= new AudioContext()
      clearTimeout(releaseTimer)
      releaseTimer = window.setTimeout(release, 5000)
      const gate = context.createGain()
      output = gate
      gate.gain.value = volume
      gate.connect(context.destination)
      await context.resume()
      if (output !== gate) return
      createVoice(
        context,
        gate,
        { ...note, start: 0, duration: 0.55 },
        instrument,
        context.currentTime + 0.01,
      )
    } catch {
      label.textContent = 'Sound unavailable. Allow audio and select the atom again.'
    }
  }

  function select(atom: Atom, phase?: number) {
    stop()
    const { score, instrument, volume } = settings()
    // Use the first matching score event, including the selected side or shell when scored.
    const note = score.find(
      (n) =>
        n.symbol === atom.el &&
        (n.phase === undefined || phase === undefined || n.phase === phase) &&
        (!n.shell || !atom.shell || atom.shell === n.shell),
    )
    const row = document.createElement('span')
    const value = document.createElement('b')
    row.append('Score note ', value)
    if (note) {
      value.textContent = noteName(note.midi) + ' · ' + note.hz.toFixed(1) + ' Hz'
      if (volume > 0) void play(note, instrument, volume, value)
    } else value.textContent = 'Not available'
    return row
  }

  function setVolume(volume: number) {
    if (output) output.gain.setTargetAtTime(volume, output.context.currentTime, 0.008)
  }
  return { select, stop, setVolume }
}
