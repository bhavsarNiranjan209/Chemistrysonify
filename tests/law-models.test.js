import test from 'node:test'
import assert from 'node:assert/strict'
import elements from '../src/data/elements.json' with { type: 'json' }
import { laws, sampleLaw, lawScore } from '../src/chem/law-models.ts'
import { atomic, candidates } from '../src/viz/reference-structures.ts'
test('computed laws produce bounded finite scores and physically scaled samples', () => {
  const samples = (law, t = 298.15, n = 1) => sampleLaw(law, t, n, elements)
  for (const law of Object.keys(laws)) {
    const rows = samples(law),
      notes = lawScore(law, rows, 4)
    assert.equal(rows.length, notes.length)
    assert.ok(notes.every((n) => n.hz > 60 && n.hz <= 2100 && n.duration > 0))
  }
  assert.deepEqual(
    samples('dalton').map((p) => p.y),
    [1, 2, 1, 2, 4],
  )
  assert.equal(samples('ideal-gas', 300, 2)[0].y, 2 * samples('ideal-gas', 300, 1)[0].y)
  assert.ok(Math.abs((299792458 / samples('balmer')[0].y) * 1e9 - 656.47) < 0.1)
  assert.ok(samples('nernst').at(-1).y < 0)
  assert.throws(() => samples('nernst', 0))
})
test('sourced water geometry and single neutral atoms support both viewer renderers', () => {
  const [water] = candidates('H2O')
  assert.equal(water.atoms.length, 3)
  assert.equal(water.bonds.length, 2)
  assert.match(water.source, /reference/)
  for (const e of elements) {
    const view = atomic(e.symbol)
    assert.deepEqual(view.atoms.map((atom) => atom.el), [e.symbol])
  }
  assert.ok(candidates('NaCl')[0].source.startsWith('https://'))
})
