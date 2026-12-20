import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import elements from '../src/data/elements.json' with { type: 'json' }
import viewer from '../src/data/viewer-elements.json' with { type: 'json' }
import source from './neutral-configurations.json' with { type: 'json' }
import { harmonic } from '../src/viz/orbital-scene.ts'
import { expandConfiguration, orbitalData } from '../src/chem/orbitals.ts'
import { makeScore } from '../src/audio/score.ts'

test('118 neutral atoms retain source populations and shell voices', () => {
  assert.equal(Object.keys(source).length, 118)
  const inventory = elements.map(({ symbol, number, configuration, shells }) => {
    const result = orbitalData(symbol)
    const atom = result.element
    const terms = result.subshells.map((s) => s.n + s.type + s.count).join(' ')
    assert.equal(terms, source[symbol], symbol)
    if (number >= 103) assert.ok(result.qualification)
    else assert.equal(atom.configuration, configuration)
    assert.deepEqual(atom.shells, shells ?? viewer[symbol].shells, symbol)
    assert.equal(
      atom.shells.reduce((a, b) => a + b),
      number,
    )
    const score = makeScore({ [symbol]: 1 }, { mode: 'shells' }, [atom])
    assert.deepEqual(
      score.map((note) => note.shell),
      atom.shells.map((_, i) => i + 1),
    )
    return {
      number,
      symbol,
      expanded: terms,
      shells: atom.shells,
      status: result.qualification || 'Reference',
      checkedAgainst: number <= 108 ? 'NIST ASD' : 'PubChem reference',
      source: result.reference,
    }
  })
  assert.equal(inventory.length, 118)
  mkdirSync('.qa/orbital', { recursive: true })
  writeFileSync('.qa/orbital/inventory.json', JSON.stringify(inventory, null, 2) + '\n')
})

test('invalid and duplicate subshells fail closed', () => {
  for (const text of ['1p1', '3d11', '4f15', '[He]1s1', '[Li]2p1', '3d0'])
    assert.throws(() => expandConfiguration(text))
  assert.equal(orbitalData('Og').qualification, 'Predicted configuration')
  assert.deepEqual(orbitalData('Lr').element.shells, [2, 8, 18, 32, 32, 8, 3])
})

test('angular examples have the expected nodes, phases and extrema', () => {
  assert.equal(harmonic(0, 0, 0, 1), 1)
  assert.equal(harmonic(1, 0, 1, 0), 0)
  assert.equal(harmonic(1, -1, 0, 0), -1)
  assert.equal(harmonic(2, 1, 0, 0), 0)
  assert.ok(Math.abs(harmonic(2, Math.SQRT1_2, Math.SQRT1_2, 0) - 1) < 1e-12)
  const r = 1 / Math.sqrt(3)
  assert.equal(harmonic(3, 1, 1, 0), 0)
  assert.ok(Math.abs(harmonic(3, -r, r, r) + 1) < 1e-12)
})
