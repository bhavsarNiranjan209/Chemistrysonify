import test from 'node:test'
import assert from 'node:assert/strict'
import { bondStretch, reactionProgress, soundMeter, siteHighlight } from '../src/viz/cinema.ts'
import { soundAt } from '../src/viz/export-timing.ts'

const note = { symbol: 'O', hz: 440, gain: 0.32, start: 0, duration: 2 }
const atom = Object.freeze({ el: 'O' })
function bins(value) {
  return {
    frequencyBinCount: 512,
    fftSize: 1024,
    context: { sampleRate: 44100 },
    getByteFrequencyData(data) {
      data.fill(0)
      data[11] = value
      data[40] = 255
    },
  }
}
test('FFT changes affect only the matching highlights, not bond geometry', () => {
  const measure = soundMeter()
  const frame = measure(0.2, [note], bins(210))
  const quiet = measure(0.2, [note], bins(105))
  assert.ok(siteHighlight(atom, frame) > 0)
  assert.equal(siteHighlight(atom, quiet), siteHighlight(atom, frame) / 2)
  assert.equal(frame.stretch, quiet.stretch)
  assert.equal(siteHighlight({ el: 'H' }, frame), 0)
  for (const state of [undefined, measure(0.2, [], bins(210)), measure(0.2, [note], bins(0))])
    assert.equal(siteHighlight(atom, state), 0)
})

test('Live and offline bond motion agree across peak changes, seeks and note boundaries', () => {
  const measure = soundMeter()
  const samples = Float32Array.from({ length: 900 }, (_, i) => Math.floor(i / 10) % 2)
  const audio = { sampleRate: 300, getChannelData: () => samples }
  const notes = [note, { ...note, symbol: 'H' }, { ...note, start: 2.1, duration: 0.15 }]
  let last = 0
  for (let i = 0; i <= 90; i++) {
    const t = i / 30
    const active = notes.filter((n) => t >= n.start && t < n.start + n.duration)
    const live = measure(t, active, bins(i % 2 ? 1 : 255))
    const offline = soundAt(notes, audio, t)
    assert.equal(live.stretch, offline.stretch)
    assert.ok(Math.abs(live.stretch) <= 0.006)
    assert.ok(Math.abs(live.stretch - last) < 0.002)
    last = live.stretch
  }
  for (const t of [0, 2, 2.05, 2.1, 2.25, 3]) assert.ok(Math.abs(bondStretch(t, notes)) < 1e-12)
  assert.ok(bondStretch(0.25, notes) > 0.005)
  assert.ok(bondStretch(0.7, notes) < -0.005)
  assert.equal(bondStretch(0.25, notes), bondStretch(0.25, [note]))
  assert.equal(soundAt(notes, audio, 0.25).stretch, bondStretch(0.25, notes))
})

test('Shell voices drive the matching atom without extra visual sites', () => {
  const frame = soundMeter()(1, [{ ...note, shell: 2 }], bins(185))
  assert.ok(siteHighlight(atom, frame) > 0)
  assert.equal(siteHighlight({ el: 'H' }, frame), 0)
  assert.deepEqual([...frame.levels.keys()], ['O'])
})
test('Reaction morph stays bounded and follows the score across playback speeds', () => {
  for (const start of [0.5, 2, 6]) {
    assert.deepEqual(
      [0, 1, 2].map((step) => reactionProgress(step * start, start)),
      [0, 0.5, 1],
    )
  }
})
