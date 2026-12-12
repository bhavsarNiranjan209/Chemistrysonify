import test from 'node:test'
import assert from 'node:assert/strict'
import { candidates, structures } from '../src/viz/reference-structures.ts'
import { parseFormula } from '../src/chem/formula-parser.ts'
import elements from '../src/data/elements.json' with { type: 'json' }
import conformers from '../src/data/conformers.json' with { type: 'json' }
import dictionary from '../src/data/ccd-geometries.json' with { type: 'json' }
import measured from '../src/data/g2-geometries.json' with { type: 'json' }
import reference from '../scripts/viewer-sources/reference.json' with { type: 'json' }
test('source records preserve atom identities, connectivity, coordinates and provenance', () => {
  for (const r of [...Object.values(conformers), ...measured, ...dictionary]) {
    const [s] = candidates(r.formula, r.name)
    assert.ok(s.source, r.name)
    assert.deepEqual(
      s.atoms.reduce((counts, a) => ((counts[a.el] = (counts[a.el] ?? 0) + 1), counts), {}),
      parseFormula(r.formula, elements).counts,
    )
    assert.equal(s.bonds.length, r.bonds.length, r.name)
    if (s.id === (r.conformer ?? r.component ?? r.formula)) {
      for (const [i, [number, ...xyz]] of r.atoms.entries()) {
        assert.equal(elements[number - 1].symbol, s.atoms[i].el)
        assert.ok(Math.hypot(...xyz.map((v, k) => v - s.atoms[i].xyz[k])) < 0.00002)
      }
      if (r.cid) assert.ok(s.source.endsWith('/' + r.cid))
      else if (r.component) assert.ok(s.source.endsWith('/' + r.component))
      else assert.equal(s.source, 'https://ase-lib.org/ase/data.html')
    } else {
      assert.ok(s.source.includes('reference') && reference[s.formula], r.name)
    }
  }
  for (const s of structures)
    for (const bond of s.bonds) assert.ok(s.atoms[bond.a] && s.atoms[bond.b] && bond.length > 0)
})
test('reference angles agree with their measured endpoints and named isomers stay distinct', () => {
  for (const ref of Object.values(reference)) {
    const [s] = candidates(ref.label, ref.name)
    assert.equal(s.angle.degrees, ref.angle.deg)
    const [a, b, c] = s.angle.ids.map((i) => s.atoms[i].xyz)
    const u = a.map((x, i) => x - b[i]),
      v = c.map((x, i) => x - b[i])
    const cosine =
      u.reduce((sum, x, i) => sum + x * v[i], 0) / (Math.hypot(...u) * Math.hypot(...v))
    assert.ok(
      Math.abs((Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI - ref.angle.deg) < 2,
    )
  }
  assert.notEqual(candidates('C6H12O6', 'Glucose')[0].id, candidates('C6H12O6', 'Fructose')[0].id)
  assert.deepEqual(candidates('C6H12O6', 'Unspecified other isomer'), [])
  assert.equal(candidates('Fe+')[0].atoms[0].formal, 1)
})
