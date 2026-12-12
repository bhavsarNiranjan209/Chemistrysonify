import test from 'node:test'
import assert from 'node:assert/strict'
import { shouldRevealVisuals } from '../src/client/mobile-transport.ts'

test('Play reveals graphics outside the usable mobile viewport in either direction', () => {
  const view = { top: 74, bottom: 780 }
  const hidden = { top: 0, bottom: 0 }
  assert.ok(shouldRevealVisuals(true, [hidden, { top: 780, bottom: 1000 }], view))
  assert.ok(shouldRevealVisuals(true, [{ top: 0, bottom: 74 }], view))
  assert.equal(shouldRevealVisuals(false, [{ top: 900, bottom: 1100 }], view), false)
  for (const visible of [
    { top: 779, bottom: 850 },
    { top: 50, bottom: 75 },
    { top: -20, bottom: 900 },
  ])
    assert.equal(
      shouldRevealVisuals(true, [hidden, visible, { top: 900, bottom: 980 }], view),
      false,
    )
  assert.equal(shouldRevealVisuals(true, [hidden], view), false)
})
