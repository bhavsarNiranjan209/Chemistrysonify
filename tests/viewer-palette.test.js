import test from 'node:test'
import assert from 'node:assert/strict'
import elements from '../src/data/elements.json' with { type: 'json' }
import { elementFill, symbolInk } from '../src/viz/palette.ts'

test('viewer symbols have legible ink on all 118 opaque fills in either theme', () => {
  assert.equal(elements.length, 118)
  const steps = new Map()
  for (const { symbol, category, period } of elements) {
    const fill = elementFill(symbol)
    assert.match(fill, /^#[a-f0-9]{6}$/)
    assert.notEqual(fill, elementFill('?'), symbol)
    const ink = symbolInk(symbol)
    assert.ok(ink === '#ffffff' || ink === '#000000', symbol)
    const [r, g, b] = fill
      .slice(1)
      .match(/../g)
      .map((pair) => {
        const v = Number.parseInt(pair, 16) / 255
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      })
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b
    assert.ok((ink === '#ffffff' ? 1.05 / (l + 0.05) : (l + 0.05) / 0.05) >= 4.5, symbol)
    if (category === 'Nonmetal') continue
    const key = category + ' ' + period
    if (steps.has(key)) assert.equal(fill, steps.get(key), symbol)
    else steps.set(key, fill)
  }
  assert.equal(new Set(steps.values()).size, steps.size)
})
