import test from 'node:test'
import assert from 'node:assert/strict'
import { contribution, presets } from '../src/lib/contributions.ts'

test('USD previews follow presets and decimal input', () => {
  assert.deepEqual(
    presets.map((n) => contribution(String(n))),
    ['$5.00', '$10.00', '$25.00', '$50.00'],
  )
  for (const [raw, result] of [
    ['18.35', '$18.35'],
    ['0,1', '$0.10'],
    ['.02', '$0.02'],
    ['12.', '$12.00'],
    ['٢٥٫٠٩', '$25.09'],
    ['0009', '$9.00'],
  ])
    assert.equal(contribution(raw), result)
})
test('invalid amounts have no preview', () => {
  for (const value of [
    '',
    ' ',
    '.',
    '0',
    '-1',
    '0.00',
    '1.234',
    '9,9,1',
    '1e4',
    'NaN',
    '99999999999999999',
    '$10',
    '1 2',
  ])
    assert.equal(contribution(value), null)
})
