import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const elements = JSON.parse(readFileSync(new URL('../src/data/elements.json', import.meta.url)))
const compounds = JSON.parse(readFileSync(new URL('../src/data/compounds.json', import.meta.url)))

test('all 118 atomic numbers and symbols have one complete record', () => {
  assert.equal(elements.length, 118)
  assert.deepEqual(
    elements.map((e) => e.number),
    Array.from({ length: 118 }, (_, i) => i + 1),
  )
  assert.equal(new Set(elements.map((e) => e.symbol)).size, 118)
  assert.equal(new Set(elements.map((e) => e.name)).size, 118)
  for (const e of elements) {
    assert.match(e.symbol, /^[A-Z][a-z]?$/)
    assert.ok(e.name && e.category && e.description)
    assert.ok(Number.isInteger(e.period) && e.period >= 1 && e.period <= 7)
    if (e.group === null) assert.ok(['Lanthanide', 'Actinide'].includes(e.category))
    else assert.ok(Number.isInteger(e.group) && e.group >= 1 && e.group <= 18)
    assert.match(e.block, /^[spdf]$/)
    assert.ok([null, 'Solid', 'Liquid', 'Gas'].includes(e.state))
    assert.ok(e.year === 'Ancient' || Number.isInteger(e.year))
    assert.ok(e.discoverer === null || typeof e.discoverer === 'string')
  }
})

test('property values retain sensible magnitudes and source units', () => {
  const maximums = {
    weight: 300,
    electronegativity: 4.1,
    radius: 450,
    ionization: 26,
    density: 30,
    melting: 7000,
    boiling: 7000,
  }
  for (const e of elements) {
    for (const [key, max] of Object.entries(maximums)) {
      const v = e[key]
      assert.ok(v === null || (Number.isFinite(v) && v > 0 && v <= max), e.symbol + ' ' + key)
    }
    if (e.melting && e.boiling) assert.ok(e.melting <= e.boiling, e.symbol)
  }
  const h = elements[0]
  assert.equal(h.radius, 120)
  assert.equal(h.ionization, 13.598)
  assert.equal(h.weight, 1.008)
  assert.equal(elements[25].weight, 55.845)
  for (const e of elements.filter((e) => ['Tc', 'Pm', 'Og'].includes(e.symbol))) {
    assert.equal(e.weight, null, 'isotope mass must never replace missing standard weight')
  }
  assert.equal(elements.at(-1).state, null)
  assert.equal(elements[1].electronegativity, null)
})

test('occupied shell counts match neutral atomic numbers, including d-block exceptions', () => {
  for (const e of elements) {
    if (e.configuration === null) {
      assert.equal(e.shells, null)
      continue
    }
    assert.ok(e.shells.length >= 1 && e.shells.length <= 7)
    e.shells.forEach((n, i) => assert.ok(Number.isInteger(n) && n > 0 && n <= 2 * (i + 1) ** 2))
    assert.equal(
      e.shells.reduce((sum, n) => sum + n, 0),
      e.number,
    )
  }
  assert.deepEqual(elements.find((e) => e.symbol === 'Fe').shells, [2, 8, 14, 2])
  assert.deepEqual(elements.find((e) => e.symbol === 'Pd').shells, [2, 8, 18, 18])
})

test('compound lookups preserve common names and capitalization in formulas', () => {
  assert.equal(compounds.water, 'H2O')
  assert.equal(compounds['table salt'], compounds['sodium chloride'])
  const symbols = new Set(elements.map((e) => e.symbol))
  for (const [name, formula] of Object.entries(compounds)) {
    assert.equal(name, name.toLowerCase())
    assert.match(formula, /^(?:[A-Z][a-z]?\d*)+$/)
    for (const symbol of formula.match(/[A-Z][a-z]?/g)) assert.ok(symbols.has(symbol))
  }
})
