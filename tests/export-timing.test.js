import test from 'node:test'
import assert from 'node:assert/strict'
import { exportSize, soundAt, speciesIndex } from '../src/viz/export-timing.ts'

test('export dimensions and target bitrates follow the short edge', () => {
  assert.deepEqual(exportSize('portrait', 1080), { width: 1080, height: 1920, bitrate: 14000000 })
  assert.deepEqual(exportSize('landscape', 720), { width: 1280, height: 720, bitrate: 8000000 })
  assert.equal(exportSize('square', 1080).width, 1080)
  assert.equal(exportSize('landscape', 1440).width, 2560)
})
test('Separate enters the first product exactly on the second chord', () => {
  assert.deepEqual(
    [0, 1, 1.99, 2, 3.99, 4].map((t) => speciesIndex(t, 2, 4, 2, 1)),
    [0, 1, 1, 2, 2, 2],
  )
})
test('vibration uses sounding notes and samples at the requested frame', () => {
  const audio = {
    sampleRate: 300,
    getChannelData: () => Float32Array.from({ length: 300 }, (_, i) => (i === 155 ? 0.4 : 0)),
  }
  const score = [{ symbol: 'Zr', start: 0.5, duration: 0.25, gain: 0.7 }]
  assert.equal(soundAt(score, audio, 0).peak, 0)
  assert.equal(soundAt(score, audio, 0.5).levels.get('Zr'), 1)
  assert.equal(soundAt(score, audio, 0.75).levels.size, 0)
})
