import test from 'node:test'
import assert from 'node:assert/strict'
import { elementChips } from '../src/lib/scientist-chips.ts'
import {
  readDirectory,
  writeDirectory,
  matchesPerson,
  comparePeople,
} from '../src/client/scientist-filters.ts'
import elements from '../src/data/elements.json' with { type: 'json' }
import scientists from '../src/data/scientists.json' with { type: 'json' }
import { fields, eras, typeNames } from '../src/chem/scientist-types.ts'
const choices = { field: fields, era: eras, type: Object.keys(typeNames) }
test('chips accept complete written formulas and reactions, retain order, skip prose and cap at five', () => {
  const chips = (...equations) =>
    elementChips(
      equations.map((equation) => ({ equation })),
      elements,
    )
  assert.deepEqual(
    chips(
      null,
      'water',
      'Iron',
      'C + words -> CO2',
      'NaNq',
      'CO2',
      '2H2 + O2 -> 2H2O',
      'Ca(OH)2',
      'Na, Cl',
    ),
    ['C', 'O', 'H', 'Ca', 'Na'],
  )
  assert.deepEqual(chips('Fe + CuSO4 -> FeSO4 + Cu'), ['Fe', 'Cu', 'S', 'O'])
  assert.deepEqual(chips(null, 'Uranium', 'Theory'), [])
})
test('formula chips preserve full symbols, hydrate components and explicit charged species', () => {
  const parse = (equation) => elementChips([{ equation }], elements)
  assert.deepEqual(parse('CoCl2·6H2O'), ['Co', 'Cl', 'H', 'O'])
  assert.deepEqual(parse('Ag+ + Cl- -> AgCl'), ['Ag', 'Cl'])
  assert.deepEqual(parse('H2O + fictional -> O2'), [])
})
test('filter groups intersect and multiple selections within each group form a union', () => {
  const p = scientists.find((p) => p.fields.length > 1)
  const record = { ...p, types: p.items.map((i) => i.type) }
  const state = {
    ...readDirectory(new URLSearchParams(), choices),
    q: p.name.toUpperCase(),
    field: [p.fields[1]],
    era: [p.era],
    type: ['T2', record.types[0]],
  }
  assert.ok(matchesPerson(record, state))
  assert.ok(matchesPerson(record, { ...state, field: ['Organic', p.fields[0]] }))
  for (const updated of [
    { q: 'unknown scientist' },
    { era: eras.filter((e) => e !== p.era) },
    { type: ['T3'] },
  ])
    assert.equal(matchesPerson(record, { ...state, ...updated }), false)
})
test('URL restores search, multiple selections, sort and view and preserves unrelated parameters', () => {
  const state = {
    q: 'Marie & Pierre',
    field: ['Physical', 'Materials'],
    era: [eras[0], eras[2]],
    type: ['T1', 'T7'],
    view: 'table',
    sort: 'ready',
  }
  const params = writeDirectory(state, new URLSearchParams('lang=en&view=cards'))
  assert.equal(params.get('lang'), 'en')
  assert.deepEqual(readDirectory(new URLSearchParams(params.toString()), choices), state)
  assert.deepEqual(
    readDirectory(new URLSearchParams('field=junk&view=no&sort=no'), choices),
    readDirectory(new URLSearchParams(), choices),
  )
  const people = [
    { ready: 1, year: 1900, name: 'B' },
    { ready: 0, year: 1800, name: 'A' },
  ]
  assert.equal([...people].sort((a, b) => comparePeople(a, b, 'ready'))[0].name, 'B')
})
