import test from 'node:test'
import assert from 'node:assert/strict'
import elements from '../src/data/elements.json' with { type: 'json' }
import compounds from '../src/data/compounds.json' with { type: 'json' }
import { parseFormula } from '../src/chem/formula-parser.ts'
import { composition } from '../src/chem/molar-mass.ts'
import { balanceReaction } from '../src/chem/reaction-balancer.ts'
const parse = (s) => parseFormula(s, elements, compounds)
const balance = (s) => balanceReaction(s, elements, compounds)
test('all symbols, names, hydrates, groups, charges and subscripts', () => {
  for (const e of elements) assert.deepEqual(parse(e.symbol).counts, { [e.symbol]: 1 })
  assert.deepEqual(parse('K4[Fe(CN)6]').counts, { K: 4, Fe: 1, C: 6, N: 6 })
  assert.deepEqual(parse('CuSO4·5H₂O').counts, { Cu: 1, S: 1, O: 9, H: 10 })
  assert.equal(parse('SO4^2-').charge, -2)
  assert.equal(parse('SO₄²⁻').charge, -2)
  assert.deepEqual(parse('water').counts, parse('H2O').counts)
  assert.deepEqual(parse('sodium').counts, { Na: 1 })
})
test('letter case repair respects intentional symbols, charges and reaction counts', () => {
  for (const [input, formula] of [
    ['na', 'Na'],
    ['NA', 'Na'],
    ['nacl', 'NaCl'],
    ['NACL', 'NaCl'],
    ['co2', 'CO2'],
    ['Co2', 'Co2'],
    ['h₂o', 'H2O'],
    ['fe2o3', 'Fe2O3'],
    ['mg(oh)2', 'Mg(OH)2'],
    ['c6h12o6', 'C6H12O6'],
    ['so4^2-', 'SO4^2-'],
  ])
    assert.equal(parse(input).formula, formula, input)
  assert.deepEqual(parse('Co').counts, { Co: 1 })
  assert.deepEqual(parse('CO').counts, { C: 1, O: 1 })
  assert.equal(balance('2h₂ + o₂ -> 2h₂o').isBalanced, true)
})

test('rejects incomplete, unsafe and oversized inputs', () => {
  for (const s of ['', '()', 'H0', 'Mg(OH', 'H2O)', '<img>', 'Qz', 'H999999999', 'H2O·'])
    assert.throws(() => parse(s))
})
test('mass and percentages handle missing standard weights', () => {
  const water = composition(parse('H2O').counts, elements)
  assert.ok(Math.abs(water.total - 18.015) < 1e-8)
  assert.ok(Math.abs(water.rows[0].percent - 11.19) < 0.01)
  assert.equal(composition({ Og: 1 }, elements).total, null)
})
test('integer nullspace conserves atoms and charge', () => {
  assert.deepEqual(balance('H2+O2->H2O').coefficients, [2, 1, 2])
  assert.deepEqual(balance('Fe + O2 <-> Fe2O3').coefficients, [4, 3, 2])
  assert.equal(balance('2H2 + O2 → 2H2O').isBalanced, true)
  assert.equal(balance('Na^+ + Cl^- -> NaCl').isBalanced, true)
  assert.throws(() => balance('H2 -> H2O'))
  assert.throws(() => balance('Fe^2+ -> Fe^3+'))
})
