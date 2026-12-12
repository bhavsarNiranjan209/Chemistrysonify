import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCatalog, counts, parseManuscript } from '../scripts/build-scientists.mjs'
import { eraFor } from '../src/chem/scientist-types.ts'
import { makeScore } from '../src/audio/score.ts'
import { balanceReaction } from '../src/chem/reaction-balancer.ts'
import { parseFormula } from '../src/chem/formula-parser.ts'
import elements from '../src/data/elements.json' with { type: 'json' }
const source = readFileSync(new URL('../docs/scientists-source.md', import.meta.url), 'utf8')
const catalog = buildCatalog(source)
test('counts come from the 100 numbered entries and ignore printed estimates', () => {
  assert.deepEqual(counts(catalog).types, {
    T1: 48,
    T2: 0,
    T3: 0,
    T4: 0,
    T5: 0,
    T6: 0,
    T7: 235,
    T8: 17,
  })
  assert.equal(counts(catalog).items, 300)
  assert.deepEqual(buildCatalog(source.replace('T7 Molecule: 235', 'T7 Molecule: 9000')), catalog)
  assert.deepEqual([1799, 1800, 1859, 1860, 1919, 1920].map(eraFor), [
    'Born before 1800',
    'Born 1800 to 1859',
    'Born 1800 to 1859',
    'Born 1860 to 1919',
    'Born 1860 to 1919',
    'Born 1920 or later',
  ])
  for (const p of catalog.scientists)
    for (const i of p.items) assert.ok(source.replaceAll('\r\n', '\n').includes(i.raw))
})
test('rejects missing, duplicate, out-of-order, mis-sized or mistyped manuscript entries', () => {
  const line = '      [T7 Molecule] Oxygen: O2'
  for (const bad of [
    source.replace('\n2. John Dalton', '\n3. John Dalton'),
    source.replace('\n2. John Dalton', '\n1. John Dalton'),
    source.slice(0, source.indexOf('100. M. Stanley')),
    source.replace(line, ''),
    source.replace(line, line + '\n' + line + '\n' + line),
    source.replace('[T1 Reaction] Combustion:', '[T9 Reaction] Combustion:'),
  ])
    assert.throws(() => parseManuscript(bad))
})
test('shared inputs compute finite, deterministic scores for every ready occurrence', () => {
  const playables = new Map(catalog.playables.map((p) => [p.id, p]))
  for (const p of catalog.scientists)
    for (const i of p.items) {
      if (i.status !== 'ready') {
        assert.equal(i.playableRef, null)
        continue
      }
      const input = playables.get(i.playableRef),
        { formula, mode, series, property } = input
      function compute() {
        const reaction = mode === 'reaction' ? balanceReaction(formula, elements) : null
        if (reaction) assert.ok(reaction.isBalanced)
        const atoms = ['element', 'chord'].includes(mode)
          ? parseFormula(formula, elements).counts
          : {}
        return makeScore(atoms, { mode, trend: series, property }, elements, reaction)
      }
      const notes = compute()
      assert.ok(notes.length && notes.every((n) => Number.isFinite(n.hz) && n.hz > 0))
      assert.deepEqual(notes, compute())
    }
  assert.equal(
    catalog.scientists[0].items[1].playableRef,
    catalog.scientists[3].items[2].playableRef,
  )
})
