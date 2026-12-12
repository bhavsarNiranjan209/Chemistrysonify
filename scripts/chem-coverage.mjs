import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { parseFormula } from '../src/chem/formula-parser.ts'
import { balanceReaction, hasArrow } from '../src/chem/reaction-balancer.ts'
import {
  candidates,
  reactionGeometry,
  reactionParts,
  standardForm,
} from '../src/viz/reference-structures.ts'
import { format, resolveConfig } from 'prettier'
const data = (name) =>
  JSON.parse(readFileSync(new URL('../src/data/' + name + '.json', import.meta.url)))
const elements = data('elements'),
  forms = data('viewer-elements'),
  structures = data('viewer-structures'),
  presets = data('studio-presets'),
  scientists = data('scientists'),
  playables = data('playables'),
  names = data('compounds')
const rows = [],
  issues = []
const dist = (p, q) => Math.hypot(...p.map((x, i) => x - q[i]))
const close = (v, w, t, why) => assert.ok(Math.abs(v - w) <= t, why + ' (' + v + ' vs ' + w + ')')
function validate(s) {
  const counts = {},
    valences = s.atoms.map(() => 0),
    unique = new Set()
  const parsed = parseFormula(s.formula, elements)
  const units = s.units ?? 1
  for (const a of s.atoms) {
    assert.ok(
      forms[a.el] &&
        a.xyz.length === 3 &&
        a.xy.length === 2 &&
        [...a.xyz, ...a.xy].every(Number.isFinite),
      'coordinate or element',
    )
    counts[a.el] = (counts[a.el] ?? 0) + 1
  }
  assert.deepEqual(
    counts,
    Object.fromEntries(Object.entries(parsed.counts).map(([e, n]) => [e, n * units])),
    'formula',
  )
  assert.equal(
    s.atoms.reduce((sum, a) => sum + a.formal, 0),
    parsed.charge * units,
    'net charge',
  )
  for (const b of s.bonds) {
    assert.ok(s.atoms[b.a] && s.atoms[b.b] && b.a !== b.b, 'invalid bond')
    assert.ok(
      [1, 2, 3].includes(b.order) ||
        (b.order === null && ['coordination', 'delocalized'].includes(b.kind)),
    )
    const k = [b.a, b.b].sort().join('/')
    assert.ok(!unique.has(k), 'duplicate bond')
    unique.add(k)
    close(b.length, dist(s.atoms[b.a].xyz, s.atoms[b.b].xyz), 0.002, 'stored bond length')
    if (b.kind === 'covalent') {
      valences[b.a] += b.order
      valences[b.b] += b.order
    }
  }
  for (let i = 0; i < s.atoms.length; i++) {
    const a = s.atoms[i]
    const limit = { H: 1, C: 4, N: 3 + Math.max(0, a.formal), O: 2 + Math.max(0, a.formal), F: 1 }[
      a.el
    ]
    if (limit != null) assert.ok(valences[i] <= limit, 'valence ' + a.el + ' ' + valences[i])
    for (const p of s.atoms.slice(0, i)) assert.ok(dist(a.xyz, p.xyz) > 0.18, 'overlapping atoms')
  }
  if (s.angle) {
    const [i, j, k] = s.angle.ids.map((i) => s.atoms[i].xyz)
    const a = dist(i, j),
      b = dist(j, k),
      c = dist(k, i)
    close(
      (Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - c * c) / (2 * a * b)))) * 180) / Math.PI,
      s.angle.degrees,
      2,
      'angle',
    )
  }
}
const byFormula = (f) => structures.filter((s) => s.formula === (f === 'C2H5OH' ? 'C2H6O' : f))
function row(kind, label, ok, reason) {
  rows.push({ kind, label, ok, reason })
}
const originalCoordinates = new Map(
  [...Object.values(data('conformers')), ...data('ccd-geometries'), ...data('g2-geometries')].map(
    (r) => [String(r.conformer || r.component || r.formula), r.atoms.map((atom) => atom.slice(1))],
  ),
)
for (const r of JSON.parse(
  readFileSync(new URL('./viewer-sources/pubchem.json', import.meta.url)),
)) {
  if (r.xyz) originalCoordinates.set('cid-' + r.cid, r.xyz)
}
for (const s of structures) {
  try {
    validate(s)
    const source = originalCoordinates.get(s.id)
    if (source) {
      assert.equal(s.atoms.length, source.length, 'source atom count')
      s.atoms.forEach((atom, index) =>
        close(dist(atom.xyz, source[index]), 0, 0.00002, 'source coordinates'),
      )
    }
  } catch (e) {
    issues.push(s.name + ' — ' + e.message)
  }
}
assert.equal(
  new Set(structures.map((s) => s.id)).size,
  structures.length,
  'Duplicate structure identifier',
)
const refInputs = JSON.parse(
  readFileSync(new URL('./viewer-sources/reference.json', import.meta.url)),
)
for (const ref of Object.values(refInputs)) {
  const s = structures.find((x) => x.id === 'reference-' + ref.label)
  assert.ok(s, ref.name)
  for (const [i, j, order, , length] of ref.bonds) {
    const bond = s.bonds.find((b) => b.a === i && b.b === j)
    assert.equal(bond?.order, order, ref.name + ' reference bond order')
    close(dist(s.atoms[i].xyz, s.atoms[j].xyz), length, 0.02, ref.name + ' cited length')
  }
  close(s.angle.degrees, ref.angle.deg, 0.01, ref.name + ' cited angle')
}
for (const e of elements) {
  const f = forms[e.symbol]
  assert.ok(f, 'missing element ' + e.symbol)
  const shells = e.shells ?? f.shells
  assert.equal(
    shells?.reduce((a, b) => a + b, 0),
    e.number,
    e.name + ' shell count',
  )
  const displayed = standardForm(e.symbol)
  assert.ok(
    displayed?.atoms.length &&
      displayed.atoms.every((a) => a.xyz.every(Number.isFinite) && a.xy.every(Number.isFinite)),
    e.name + ' form or explicit atom fallback',
  )
  row('Element atom', e.name, true, e.symbol + ' · ' + shells.join(', '))
  const form = f.form,
    found =
      form &&
      (form.molecule
        ? byFormula(form.molecule).length
        : form.monatomic || (form.cell?.length === 3 && form.sites?.length > 0))
  row(
    'Element form',
    e.name,
    Boolean(found),
    found
      ? (form.symmetry ?? form.molecule ?? 'Monatomic gas')
      : e.symbol === 'Hg'
        ? 'Liquid at standard conditions; no repeating unit cell'
        : 'No verified standard-state record in this collection',
  )
}
const formulae = new Set([
    ...presets.map((p) => p.formula),
    ...Object.values(names),
    ...structures.map((r) => r.formula),
  ]),
  reactions = new Set()
for (const p of playables) {
  if (!p.formula) continue
  if (hasArrow(p.formula)) reactions.add(p.formula)
  else formulae.add(p.formula)
}
for (const r of reactions) {
  const balanced = balanceReaction(r, elements, names)
  assert.deepEqual(balanced.reactants, balanced.products)
  balanced.species.flat().forEach((f) => formulae.add(f))
  const actual = reactionGeometry(balanced)
  assert.ok(actual && actual.map.length === actual.s.atoms.length / 2, r + ' atom correspondence')
  assert.ok(
    actual.map.every((j, i) => actual.s.atoms[i].el === actual.s.atoms[j].el),
    r + ' element correspondence',
  )
  assert.equal(new Set(actual.map).size, actual.map.length, r + ' unique destinations')
  const charge = reactionParts(balanced).map((side) =>
    side.reduce((sum, p) => sum + p.count * parseFormula(p.formula, elements).charge, 0),
  )
  assert.equal(charge[0], charge[1], r + ' net charge')
  const missing = reactionParts(balanced)
    .flat()
    .filter((p) => !p.record)
    .map((p) => p.formula)
  row(
    'Reaction',
    r,
    !missing.length,
    missing.length ? 'Missing or ambiguous species ' + missing.join(', ') : balanced.equation,
  )
}
for (const f of [...formulae].sort()) {
  if (elements.some((e) => e.symbol === f)) continue
  const found = byFormula(f)
  row(
    'Molecule or ion',
    f,
    !!found.length,
    found.map((s) => s.name).join(' / ') || 'No identity-matched geometry',
  )
}
for (const s of structures)
  row(
    'Named structure',
    s.name,
    !issues.some((i) => i.startsWith(s.name + ' —')),
    s.formula + ' · ' + s.id,
  )
const byId = new Map(playables.map((p) => [p.id, p]))
for (const person of scientists)
  for (const item of person.items) {
    if (item.status !== 'ready' || item.type !== 'T7') continue
    const formula = byId.get(item.playableRef)?.formula
    assert.ok(
      formula && candidates(formula, item.title).length === 1,
      person.name + ' / ' + item.title + ' identity',
    )
  }
for (const person of scientists)
  for (const item of person.items) {
    if (item.status === 'ready' || !['T1', 'T7'].includes(item.type)) continue
    row('Read-only scientist item', person.name + ' / ' + item.title, false, item.statusReason)
  }
const report = [
  '# Structure coverage',
  '',
  'Each row applies to both views. Each indexed structure supplies one atom list, one bond list and two coordinate layouts. A missing geometry remains visible as an unavailable state.',
  '',
  '| Item type | 2D and 3D available | Total |',
  '| --- | ---: | ---: |',
]
for (const k of new Set(rows.map((r) => r.kind))) {
  const group = rows.filter((r) => r.kind === k)
  report.push('| ' + k + ' | ' + group.filter((r) => r.ok).length + ' | ' + group.length + ' |')
}
report.push(
  '',
  '| Type | Item | 2D | 3D | Validation / source record |',
  '| --- | --- | --- | --- | --- |',
)
for (const r of rows)
  report.push(
    '| ' +
      [r.kind, r.label, r.ok ? 'Pass' : 'Unavailable', r.ok ? 'Pass' : 'Unavailable', r.reason]
        .map((v) => String(v).replaceAll('|', ' / ').replace(/\s+/g, ' '))
        .join(' | ') +
      ' |',
  )
if (!process.argv.includes('--check')) {
  const path = new URL('../docs/structure-coverage.md', import.meta.url)
  writeFileSync(
    path,
    await format(report.join('\n') + '\n', {
      ...(await resolveConfig('docs/structure-coverage.md')),
      parser: 'markdown',
    }),
  )
}
console.log(report.slice(4, 12).join('\n'))
if (issues.length) throw Error(issues.join('\n'))
if (rows.some((r) => !r.ok && !['Read-only scientist item', 'Element form'].includes(r.kind)))
  throw Error('Coverage has unresolved records.')

if (process.argv.includes('--strict'))
  console.log(
    'Every molecular and reaction record passed. The element form rows distinguish measured forms from atom-only fallbacks.',
  )
