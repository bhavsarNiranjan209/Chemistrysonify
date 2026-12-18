import test from 'node:test'
import assert from 'node:assert/strict'
import { diagramLayout, modelRadii, preferredAngle, project } from '../src/viz/geometry.ts'
import { bondStrokes } from '../src/viz/structure-annotations.ts'
import { atomic, elementInfo, standardForm, structures } from '../src/viz/reference-structures.ts'
import { specialStructure } from '../src/viz/special-structures.ts'
import snapshot from '../src/data/special-structures.json' with { type: 'json' }

test('the calcium cell keeps all fourteen sites distinct from both opening directions', () => {
  const s = standardForm('Ca')
  assert.equal(s.atoms.length, 14)
  const diagram = diagramLayout(s, 314, 258)
  assert.equal(diagram.edges.length, 12)
  const angle = preferredAngle(s, true)
  const points = s.atoms.map((a) => project(a.xyz, ...angle))
  const radii = modelRadii(s)
  for (const view of [diagram, { points, radii }]) {
    view.points.forEach(([x, y], i) => {
      view.points.slice(0, i).forEach(([u, v], j) => {
        assert.ok(Math.hypot(x - u, y - v) > 1.35 * (view.radii[i] + view.radii[j]))
      })
    })
  }
})

function checkOpeningView(s) {
  const angle = preferredAngle(s, true)
  const points = s.atoms.map((a) => project(a.xyz, ...angle))
  const radii = modelRadii(s)
  points.forEach(([x, y], i) => {
    assert.ok(Number.isFinite(radii[i]) && radii[i] > 0, s.name)
    for (let j = 0; j < i; j++) {
      assert.ok(
        Math.hypot(x - points[j][0], y - points[j][1]) > radii[i] + radii[j],
        s.name + ' overlaps at ' + i + ' and ' + j,
      )
    }
  })
}

test('every neutral atom renders a single inspectable sphere', () => {
  for (const symbol of elementInfo.keys()) {
    const s = atomic(symbol)
    checkOpeningView(s)
    assert.deepEqual(
      s.atoms.map((a) => a.el),
      [symbol],
    )
    assert.equal(s.bonds.length, 0)
  }
})

test('cell contacts use actual site pairs and carry no bond order', () => {
  const cells = Array.from(elementInfo.keys(), standardForm).filter((s) => s.edges?.length)
  for (const cell of cells) {
    assert.ok(cell.bonds.length, cell.name)
    for (const b of cell.bonds) {
      const p = cell.atoms[b.a].xyz,
        q = cell.atoms[b.b].xyz
      assert.equal(b.kind, 'lattice')
      assert.equal(b.order, null)
      assert.equal(b.length, Math.hypot(...p.map((x, i) => x - q[i])))
    }
  }
  assert.equal(standardForm('Sc').bonds.length, 16)
  assert.equal(standardForm('Ca').bonds.length, 36)
})

test('the shared parallel view separates large conformers and all crystal sites', () => {
  const cells = Array.from(elementInfo.keys(), standardForm).filter((s) => s.edges?.length)
  for (const s of [...cells, ...structures.filter((s) => s.atoms.length > 15)]) checkOpeningView(s)
})

test('Special Chemistry fits the compact diagram without mutating the recorded sites', () => {
  for (const row of snapshot) {
    const s = specialStructure(row.cid, row.formula)
    if (s.atoms.length > 15) checkOpeningView(s)
    const { points, radii } = diagramLayout(s, 200, 160)
    points.forEach(([x, y], i) => {
      assert.deepEqual(s.atoms[i].xyz, row.atoms[i].slice(1, 4))
      const r = radii[i]
      assert.ok(r > 0 && x >= r && y >= r && x + r <= 200 && y + r <= 160, s.name)
      for (let j = 0; j < i; j++)
        assert.ok(Math.hypot(x - points[j][0], y - points[j][1]) >= r + radii[j], s.name)
    })
    if (s.angle) assert.ok(s.angle.degrees > 0 && s.angle.degrees <= 180)
  }
})

test('the same recorded bond types have distinct stroke patterns in both dimensions', () => {
  const bonds = structures.flatMap((s) => s.bonds)
  const pattern = (kind, order) =>
    bondStrokes(bonds.find((b) => b.kind === kind && b.order === order))
  assert.deepEqual(
    [1, 2, 3].map((n) => pattern('covalent', n).length),
    [1, 2, 3],
  )
  assert.notDeepEqual(pattern('ionic', 1), pattern('coordination', null))
  assert.deepEqual(
    pattern('delocalized', null).map((s) => Boolean(s.dash)),
    [false, true],
  )
})
