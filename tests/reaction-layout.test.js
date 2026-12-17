import assert from 'node:assert/strict'
import test from 'node:test'
import elements from '../src/data/elements.json' with { type: 'json' }
import playables from '../src/data/playables.json' with { type: 'json' }
import names from '../src/data/compounds.json' with { type: 'json' }
import { balanceReaction } from '../src/chem/reaction-balancer.ts'
import { collections } from '../src/data/special.ts'
import { specialInputs } from '../src/viz/special-structures.ts'
import { reactionLayout } from '../src/viz/reaction-layout.ts'
import { standardForm, elementInfo } from '../src/viz/reference-structures.ts'
import { cellFaces } from '../src/viz/cell-frame.ts'
import { bondVisibility, reactionTween } from '../src/viz/cinema.ts'

test('Haber starts with four molecules and settles on two ammonia molecules', () => {
  const equation = balanceReaction('N2 + 3H2 <-> 2NH3', elements, names)
  const { s, map, products, owners } = reactionLayout(equation)
  assert.equal(map.length, 8)
  assert.equal(products.atoms.length, 8)
  assert.equal(products.bonds.length, 6)
  assert.deepEqual(
    s.bonds.slice(0, 4).map((b) => b.order),
    [3, 1, 1, 1],
  )
  assert.equal(owners.filter((o) => o.side === 1 && o.index === 0).length, 2)
  assert.equal(bondVisibility(reactionTween(0), false), 1)
  assert.equal(bondVisibility(reactionTween(0.5), false), 0)
  assert.equal(bondVisibility(reactionTween(0.5), true), 0)
  assert.equal(bondVisibility(reactionTween(1), true), 1)
})

test('both endpoints preserve species, atom indices and bond lengths for every bundled reaction', () => {
  const equations = [
    ...playables
      .filter((p) => p.mode === 'reaction')
      .map((p) => balanceReaction(p.formula, elements, names)),
    ...collections
      .flatMap((g) => g.items)
      .filter((i) => i.kind === 'reaction')
      .map((i) => specialInputs(i).reaction),
  ]
  assert.equal(equations.length, 43)
  for (const equation of equations) {
    const { s, map, products, owners } = reactionLayout(equation)
    assert.equal(new Set(map).size, products.atoms.length)
    map.forEach((target, i) => assert.equal(s.atoms[i].el, s.atoms[target].el))
    s.atoms.forEach((a, i) => assert.equal(owners[i].model.atoms[owners[i].index].el, a.el))
    for (const { a, b } of s.bonds) {
      const first = owners[a],
        last = owners[b]
      const distance = (p, q) => Math.hypot(...p.xyz.map((x, i) => x - q.xyz[i]))
      assert.ok(
        Math.abs(
          distance(s.atoms[a], s.atoms[b]) -
            distance(first.model.atoms[first.index], last.model.atoms[last.index]),
        ) < 1e-6,
      )
    }
  }
})
test('a missing species does not produce a fabricated animation', () => {
  assert.equal(
    reactionLayout({ species: [['H2'], ['unknown']], coefficients: [1, 1], equation: 'unknown' }),
    undefined,
  )
})
test('element cell faces use only documented corners', () => {
  for (const symbol of elementInfo.keys()) {
    const cell = standardForm(symbol)
    if (!cell.edges?.length) continue
    const faces = cellFaces(cell.edges)
    assert.equal(faces.length, 6, symbol)
    assert.ok(faces.flat().every((p) => cell.edges.flat().includes(p)))
  }
})
