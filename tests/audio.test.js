import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { makeScore, noteName, modeNames } from '../src/audio/score.ts'
import { exportMidi } from '../src/audio/engine.ts'

import { limiterCurve } from '../src/audio/curve.ts'

test('limiter curve preserves quiet signals and bounds peaks symmetrically', () => {
  const curve = limiterCurve()
  const middle = (curve.length - 1) / 2
  assert.equal(curve[middle], 0)
  assert.equal(curve[middle * 1.5], 0.5)
  assert.ok(curve.at(-1) > 0.8 && curve.at(-1) < 0.95)
  for (let i = 1; i < curve.length; i++) {
    assert.ok(curve[i] >= curve[i - 1])
    assert.ok(Math.abs(curve[i] + curve[curve.length - 1 - i]) < 1e-6)
  }
})
const elements = JSON.parse(readFileSync(new URL('../src/data/elements.json', import.meta.url)))
const all = Object.fromEntries(elements.map((el) => [el.symbol, 1]))
const water = { H: 2, O: 1 }
const bothSides = { reactants: { H: 4, O: 2 }, products: { H: 4, O: 2 } }

test('every element reproducibly maps inside the selected root, scale and pitch range', () => {
  const bounds = { full: [36, 96], low: [36, 72], high: [60, 96] }
  for (const [range, [low, high]] of Object.entries(bounds)) {
    for (const root of [0, 5, 11]) {
      const options = { range, root, scale: 'major' }
      const score = makeScore(all, options, elements)
      assert.equal(score.length, 118)
      assert.deepEqual(score, makeScore(all, options, elements))
      for (const { midi, hz, cutoff, reason } of score) {
        assert(midi >= low && midi <= high && hz >= 65 && hz <= 2100)
        assert([0, 2, 4, 5, 7, 9, 11].includes((midi - root + 12) % 12))
        assert(Number.isFinite(cutoff))
        assert(reason.includes('Artistic'))
      }
    }
  }
  assert.equal(noteName(69), 'A4')
  const fBlock = makeScore({ La: 1, Lu: 1, Ac: 1, Lr: 1 }, {}, elements)
  assert(fBlock[0].midi < fBlock[1].midi && fBlock[2].midi < fBlock[3].midi)
  assert(fBlock[0].reason.includes('series position 1 of 15'))
})

test('all modes generate deterministic events with valid timing and gain', () => {
  for (const mode of modeNames) {
    const options = { mode, duration: 4, speed: 2 }
    const score = makeScore(water, options, elements, bothSides)
    assert(score.length > 0)
    assert.deepEqual(score, makeScore(water, options, elements, bothSides))
    for (const note of score) {
      assert(note.duration > 0 && note.start >= 0 && note.start + note.duration <= 2.000001)
      assert(note.gain > 0 && note.gain <= 0.7)
    }
  }
  const reaction = makeScore({}, { mode: 'reaction' }, elements, bothSides)
  assert(reaction[0].midi > reaction[2].midi)
  const walk = makeScore(water, { mode: 'walk' }, elements)
  assert.deepEqual(
    walk.map((e) => e.symbol),
    ['H', 'H', 'O'],
  )
  const large = makeScore({ C: 999, H: 1000, O: 1 }, { mode: 'walk' }, elements)
  assert.equal(large.length, 128)
  assert.equal(large.at(-1).symbol, 'O')
})

test('shells use reported populations; missing shells and trend values are skipped', () => {
  const score = makeScore({ O: 1 }, { mode: 'shells' }, elements)
  assert.equal(score.length, 2)
  assert(Math.abs(score[1].gain / score[0].gain - Math.sqrt(6 / 2)) < 1e-10)
  const rows = elements.map((el) => ({
    ...el,
    shells: null,
    radius: el.symbol === 'H' ? 100 : null,
  }))
  assert.deepEqual(makeScore({ O: 1 }, { mode: 'shells' }, rows), [])
  const trend = makeScore({}, { mode: 'trend', property: 'radius', trend: 'group1' }, rows)
  assert.equal(trend.length, 1)
  assert(Number.isFinite(trend[0].hz))
  assert.deepEqual(makeScore({}, { mode: 'trend', property: 'radius', trend: 'group18' }, rows), [])
  const table = makeScore({}, { mode: 'trend', trend: 'period3', property: 'ionization' }, elements)
  const byValue = [...table].sort(
    (a, b) =>
      elements.find((el) => el.symbol === a.symbol).ionization -
      elements.find((el) => el.symbol === b.symbol).ionization,
  )
  assert(byValue.every((n, i) => !i || n.midi >= byValue[i - 1].midi))
})

test('MIDI length, tempo, note numbers, simultaneous notes and note-off ticks match the score', async () => {
  const score = makeScore(water, { duration: 3 }, elements)
  const file = new Uint8Array(await exportMidi(score, { instrument: 'bell' }).arrayBuffer())
  const text = new TextDecoder()
  assert.equal(text.decode(file.slice(0, 4)), 'MThd')
  assert.equal(text.decode(file.slice(14, 18)), 'MTrk')
  assert.equal(new DataView(file.buffer).getUint32(18), file.length - 22)
  assert.deepEqual([...file.slice(22, 29)], [0, 255, 81, 3, 7, 161, 32])
  let cursor = 29
  let tick = 0
  const notes = []
  while (cursor < file.length) {
    let delta = 0
    while (true) {
      const b = file[cursor++]
      delta = delta * 128 + (b & 127)
      if (!(b & 128)) break
    }
    tick += delta
    const status = file[cursor++]
    if (status === 255) {
      assert.deepEqual([...file.slice(cursor)], [47, 0])
      break
    }
    const kind = status >> 4
    const key = file[cursor++]
    if (kind === 12) continue
    cursor++
    if (kind === 8 || kind === 9) notes.push([kind, key, tick])
  }
  assert.deepEqual(notes, [
    ...score.map((e) => [9, e.midi, 0]),
    ...score.map((e) => [8, e.midi, 2880]),
  ])
})
