import test from 'node:test'
import assert from 'node:assert/strict'
import { haber, lessonBonds, readLesson } from '../src/chem/lesson.ts'
import { candidates, standardForm } from '../src/viz/reference-structures.ts'

test('lesson reads atom counts separately from reviewed bonds', () => {
  const water = readLesson('H₂O')
  assert.deepEqual(water.counts, { H: 2, O: 1 })
  assert.deepEqual(lessonBonds(water, candidates('H2O')[0]), ['2 × H–O'])
  assert.deepEqual(lessonBonds(readLesson('O2'), candidates('O2')[0]), ['O=O'])
  assert.deepEqual(lessonBonds(readLesson('Zr'), standardForm('Zr')), [undefined])
  assert.deepEqual(lessonBonds(readLesson('C6H12O6')), [undefined])
  assert.equal(readLesson('water').identity, 'water')
  assert.throws(() => readLesson('Xx'))
})
test('reaction breakdown preserves bond orders and coefficients on both sides', () => {
  const lesson = readLesson(haber)
  assert.deepEqual(lesson.counts, { N: 2, H: 6 })
  assert.deepEqual(lessonBonds(lesson), ['N≡N + 3 × H–H', '6 × H–N'])
  assert.deepEqual(lessonBonds(readLesson('H2 + O2 -> H2O')), ['2 × H–H + O=O', '4 × H–O'])
})
