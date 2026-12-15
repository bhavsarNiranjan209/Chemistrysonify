import test from 'node:test'
import assert from 'node:assert/strict'
import { reactionProgress, soundMeter, siteMotion } from '../src/viz/cinema.ts'

const note = { symbol: 'O', hz: 440, gain: 0.32 }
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
test('Cinema uses active frequencies and playback time, and returns to rest without sound', () => {
  const measure = soundMeter()
  const frame = measure(0.2, [note], bins(210))
  const wave = siteMotion(atom, 0, frame)
  assert.ok(wave.ring > 0)
  assert.deepEqual(wave, siteMotion(atom, 0, measure(0.2, [note], bins(210))))
  assert.notDeepEqual(wave, siteMotion(atom, 1, frame))
  assert.equal(siteMotion(atom, 0, measure(0.2, [note], bins(105))).x, wave.x / 2)
  assert.equal(siteMotion({ el: 'H' }, 1, frame).ring, 0)
  for (const state of [undefined, measure(0.2, [], bins(210)), measure(0.2, [note], bins(0))])
    assert.deepEqual(siteMotion(atom, 0, state), { x: 0, y: 0, z: 0, ring: 0 })
})
test('Shell notes highlight the sounding shell and the nucleus', () => {
  const frame = soundMeter()(1, [{ ...note, shell: 2 }], bins(185))
  assert.ok(siteMotion({ ...atom, shell: 2 }, 1, frame).ring > 0)
  assert.equal(siteMotion({ ...atom, shell: 1 }, 1, frame).ring, 0)
  assert.ok(siteMotion({ ...atom, shell: 0 }, 0, frame).ring > 0)
})
test('Reaction morph stays bounded and follows the score across playback speeds', () => {
  for (const start of [0.5, 2, 6]) {
    assert.deepEqual(
      [0, 1, 2].map((step) => reactionProgress(step * start, start)),
      [0, 0.5, 1],
    )
  }
})
