import test from 'node:test'
import assert from 'node:assert/strict'
import {
  contribution,
  presets,
  formatAmount,
  benchPreview,
  treats,
  suggested,
} from '../src/lib/contributions.ts'

test('Support uses whole USD, including Arabic input and grouped thousands', () => {
  assert.deepEqual(presets.map(formatAmount), ['$5', '$10', '$50', '$200', '$500'])
  assert.deepEqual(
    treats.map((t) => t.price),
    [3, 8, 15],
  )
  assert.equal(suggested.id, 'breakfast')
  for (const [raw, amount] of [
    ['1', 1],
    ['٢٥', 25],
    ['۰۰۱۲', 12],
    [' 0009 ', 9],
    ['999999', 999999],
    ['1,000,000', 1000000],
  ])
    assert.equal(contribution(raw), amount)
  assert.equal(formatAmount(1000000), '$1,000,000')
})
test('Out-of-range and malformed values have no preview', () => {
  for (const raw of [
    '',
    ' ',
    '0',
    '-1',
    '0.1',
    '1.23',
    '1,2',
    '12,34',
    '1e4',
    'NaN',
    '1 2',
    '$10',
    '1000001',
    '1,000,001',
    '99999999999999999',
  ])
    assert.equal(contribution(raw), null, raw)
})
test('The bench preserves the selected treat, caps the drawing and reserves the diamond for the maximum', () => {
  for (const t of treats) {
    assert.equal(benchPreview(1, t).count, 0)
    assert.equal(benchPreview(1, t).shown, 1)
    assert.equal(benchPreview(3 * t.price, t).shown, 3)
    assert.equal(benchPreview(999999, t).item, t.id)
    assert.equal(benchPreview(999999, t).shown, 8)
    assert.equal(benchPreview(999999, t).count, Math.floor(999999 / t.price))
    assert.deepEqual(benchPreview(1000000, t), {
      item: 'diamond',
      count: 1,
      shown: 1,
      label: 'carbon',
    })
  }
})
