import test from 'node:test'
import assert from 'node:assert/strict'
import { diagramLayout, project } from '../src/viz/geometry.ts'
import { standardForm, structures, elementInfo, atomic } from '../src/viz/reference-structures.ts'

test('each structure and both forms of every element fit the stage with separated glossy sites', () => {
  const records = [
    ...structures,
    ...[...elementInfo.keys()].flatMap((symbol) => [atomic(symbol), standardForm(symbol)]),
  ]
  for (const record of records) {
    for (const [w, h] of [
      [200, 160],
      [540, 320],
    ]) {
      const { points, radii, edges } = diagramLayout(record, w, h)
      for (const [i, [x, y]] of points.entries()) {
        const r = radii[i]
        assert.ok(
          r > 0 && x - r >= 0 && x + r <= w && y - r >= 0 && y + r <= h,
          record.name + ' clipped atom',
        )
        for (let j = 0; j < i; j++)
          assert.ok(
            Math.hypot(x - points[j][0], y - points[j][1]) >= r + radii[j] - 1e-8,
            record.name + ' overlapping atoms',
          )
      }
      for (const [x, y] of edges.flat())
        assert.ok(x >= 0 && x <= w && y >= 0 && y <= h, record.name + ' clipped edge')
    }
  }
})
test('quarter turn projects depth horizontally and preserves the centre', () => {
  const initial = project([0, 0, 50], 0, 0),
    turned = project([0, 0, 50], Math.PI / 2, 0)
  assert.equal(initial[0], 0)
  assert.equal(Math.abs(turned[0]), 50)
  assert.ok(Math.abs(turned[2]) < 1e-8)
  assert.ok(project([0, 0, 0], 1, 2).every((v) => v === 0))
})
