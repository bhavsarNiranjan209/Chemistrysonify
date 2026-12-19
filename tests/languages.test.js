import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { languages } from '../src/i18n/locales.js'
import { fragments, technical, keyOf } from '../src/i18n/messages.js'
import elements from '../src/data/elements.json' with { type: 'json' }
import { makeScore } from '../src/audio/score.ts'

test('locale dictionaries cover language settings, reaction controls and policy titles', () => {
  assert.equal(Object.keys(languages).length, 20)
  for (const locale of Object.keys(languages)) {
    if (locale === 'en-US') continue
    const dict = JSON.parse(readFileSync('public/locales/' + locale + '.json', 'utf8'))
    if (locale === 'en-GB') {
      assert.equal(dict['Ionization energy'], 'Ionisation energy')
      continue
    }
    for (const key of [
      'Language settings',
      'Choose a language',
      'Reaction layout',
      'Together',
      'Separate',
      'Terms of Service',
      'Privacy Policy',
      'Contact',
      'Play',
      'Pause',
      'Resume',
      'Stop',
      'Not available',
      ...elements.map((e) => e.name),
    ]) {
      assert.ok(dict[key]?.trim(), locale + ' missing ' + key)
    }
    assert.notEqual(dict.Together, dict.Separate)
    for (const e of elements) assert.ok(!dict[e.symbol], locale + ' translates ' + e.symbol)
  }
})

test('dynamic messages retain chemical notation and counts when split', () => {
  const parts = [
    'Step 2, 2 × H₂O',
    'Playing C6H12O6 · Artistic sonification',
    'Suggested balance: 2H2 + O2 → 2H2O. Playback uses these coefficients.',
    'Piano roll for 15 notes over 4.05 seconds.',
    'Remove He from basket',
    '8 O Oxygen Nonmetal',
    '8 of 118 elements',
    'Water ball-and-stick model',
    'Carbon dioxide, species 2',
    'Swipe or use ← → to change species. Drag or use Shift + arrows to rotate. Select an atom to inspect it.',
    ...makeScore(Object.fromEntries(elements.map((e) => [e.symbol, 2])), {}, elements).map(
      (note) => note.reason,
    ),
  ]
  const ar = JSON.parse(readFileSync('public/locales/ar.json', 'utf8'))
  for (const s of parts) {
    const pieces = fragments(s)
    assert.equal(pieces.join(''), s)
    for (const piece of pieces) {
      const key = keyOf(piece)
      assert.ok(technical(key) || ar[key], key + ' from ' + s)
    }
  }
  assert.equal(keyOf('12 of 100 scientists'), '# of # scientists')
  assert.equal(keyOf('8 of 118 elements'), '# of # elements')
  for (const sample of [
    'Co',
    'CO',
    'H₂ + I₂ ⇌ 2HI',
    'N₂ + 3H₂ ⇌ 2NH₃',
    '2CH₃OH ⇌ CH₃OCH₃ + H₂O',
    '[Rn] 7s2 5f14 6d10',
    'Na, Cl, Be',
  ]) {
    assert.ok(technical(sample), sample)
  }
})
