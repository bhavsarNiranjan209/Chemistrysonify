import test from 'node:test'
import assert from 'node:assert/strict'
import { collections } from '../src/data/special.ts'
import { validateSpecial } from '../src/lib/special-catalog.ts'
import { specialScore } from '../src/chem/special.ts'
import { sharedCompound, sharedReaction, specialInputs } from '../src/viz/special-structures.ts'
import { reactionGeometry, reactionParts, atomic } from '../src/viz/reference-structures.ts'

const entries = collections.flatMap((group) => group.items)
test('Special Chemistry checks source, geometry, atom counts and charges', () => {
  assert.deepEqual(
    collections.map((g) => g.items.length),
    [20, 18, 24, 20, 20, 18, 16, 20],
  )
  assert.equal(entries.length, 156)
  validateSpecial()
  const broken = structuredClone(collections)
  broken[0].items[0].formula = 'H2O'
  assert.throws(() => validateSpecial(broken), /NEEDS DATA/)
  broken[0].items[0].source = 'https://example.org'
  assert.throws(() => validateSpecial(broken), /Invalid source/)
})
test('Every special entry has a deterministic score and a resolved structure', () => {
  entries.forEach((item) => {
    const score = specialScore(item)
    assert.ok(
      score.length && score.every((n) => n.hz > 0 && n.duration > 0 && n.gain > 0),
      item.name,
    )
    assert.deepEqual(score, specialScore(item))
    const view = specialInputs(item)
    if (view.reaction) {
      assert.equal(view.reaction.isBalanced, true)
      assert.ok(reactionGeometry(view.reaction), item.name)
      assert.deepEqual(new Set(score.map((note) => note.phase)), new Set([0, 1]))
    } else if (view.records) {
      assert.equal(view.records[0].name, item.name)
      assert.ok(view.records[0].bonds.length)
    } else
      assert.deepEqual(
        atomic(view.formula).atoms.map((a) => a.el),
        [view.formula],
      )
  })
})
test('Library links recover the named compound only for a matching ID and formula', () => {
  for (const item of entries.filter((i) => i.kind === 'compound')) {
    const id = 'special-' + item.cids[0]
    assert.deepEqual(sharedCompound(id, item.formula), specialInputs(item).records[0])
  }
  assert.equal(sharedCompound('special-7501', 'H2O'), undefined)
  assert.equal(sharedCompound('special-0', 'C8H8'), undefined)
})

test('Sucrose hydrolysis keeps its two isomeric products distinct', () => {
  const item = entries.find((row) => row.name === 'Sucrose hydrolysis')
  const products = reactionParts(specialInputs(item).reaction)[1]
  assert.deepEqual(
    products.map((p) => p.formula),
    ['C6H12O6', 'C6H12O6'],
  )
  assert.deepEqual(
    products.map((p) => p.record.name),
    ['D-Glucose', 'D-Fructose'],
  )
})

test('shared reactions require the catalog equation and ordered compound IDs', () => {
  const reactions = entries.filter((item) => item.kind === 'reaction')
  assert.equal(reactions.length, 24)
  for (const item of reactions) {
    const ids = item.cids.map((cid) => 'special-' + cid)
    const expected = specialInputs(item).reaction
    const restored = sharedReaction(ids.join(','), expected.equation)
    assert.deepEqual(restored, { ...expected, title: item.name })
    assert.deepEqual(sharedReaction(null, expected.equation), restored)
    assert.equal(sharedReaction(ids.slice(1).join(','), expected.equation), undefined)
    assert.equal(
      sharedReaction(ids.join(','), reactions.find((other) => other !== item).formula),
      undefined,
    )
  }
  const sugar = reactions.find((item) => item.name === 'Sucrose hydrolysis')
  const swapped = 'special-5988,special-962,special-2723872,special-5793'
  assert.equal(sharedReaction(swapped, sugar.formula), undefined)
  assert.equal(sharedReaction(null, 'invalid'), undefined)
})
