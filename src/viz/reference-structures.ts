import raw from '../data/viewer-structures.json' with { type: 'json' }
import formData from '../data/viewer-elements.json' with { type: 'json' }
import elements from '../data/elements.json' with { type: 'json' }

import compounds from '../data/compounds.json' with { type: 'json' }
import presets from '../data/studio-presets.json' with { type: 'json' }
import { parseFormula } from '../chem/formula-parser.ts'

export type Point = [number, number, number]
export type Pair = [number, number]
export interface Atom {
  el: string
  xyz: Point
  xy: Pair
  formal: number | null
  partial: number | null
  pairs: number | null
  occupancy?: number
  shell?: number
}
export interface Bond {
  a: number
  b: number
  order: number | null
  kind: string
  stereo: string
  length: number
}
export interface Structure {
  id: string
  name: string
  formula: string
  atoms: Atom[]
  bonds: Bond[]
  source: string
  shape: string
  angle: { ids: Point; degrees: number } | null
  dipole: number | null
  edges?: [Point, Point][]
  reaction?: boolean
  displayRadii?: number[]
  shellRadii?: number[]
}
interface Form {
  molecule?: string
  monatomic?: boolean
  symmetry?: string
  cell?: Point[]
  occupancies?: number[]
  sites?: Point[]
  source?: string
}
export const structures = raw as Structure[]
export const elementInfo = new Map(elements.map((e) => [e.symbol, e]))
export const metrics = formData as unknown as Record<
  string,
  {
    covalent: number | null
    vdw: number | null
    form: Form | null
    shells?: number[]
    shellNote?: string
  }
>
// Family swatches follow the Library palette. Common neighbours use distinct tints.
const familyColors: Record<string, string> = {
  Actinide: '#5ad1b5',
  'Alkali metal': '#b79cff',
  'Alkaline earth metal': '#f2a65a',
  Halogen: '#6aa5ff',
  Lanthanide: '#ff8fb0',
  Metalloid: '#7bd88f',
  'Noble gas': '#c4dc6e',
  Nonmetal: '#f08fc0',
  'Post-transition metal': '#4fd1c5',
  'Transition metal': '#e8b64c',
}
// Members of a periodic group share their display swatch across every surface.
const groupColors: Record<number, string> = {
  1: '#b79cff',
  2: '#f2a65a',
  8: '#dfa16b',
  14: '#f2b84b',
  15: '#6aa5ff',
  16: '#2dd4bf',
}
export function atomColor(atom: Atom) {
  if (atom.shell) return '#85dacc'
  const e = elementInfo.get(atom.el)!
  if (e.category === 'Alkali metal') return '#d6bcfc'
  if (e.category === 'Nonmetal' || e.category === 'Transition metal')
    return groupColors[e.group ?? 0] ?? familyColors[e.category]
  return familyColors[e.category] ?? '#aebac4'
}
export function bondColor(atom: Atom) {
  const color = atomColor(atom).slice(1)
  return (
    '#' +
    ['cf', 'd8', 'dc']
      .map((tint, i) =>
        Math.round(0.65 * parseInt(color.slice(2 * i, 2 * i + 2), 16) + 0.35 * parseInt(tint, 16))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

export function atomLabel(atom: Atom, index: number) {
  if (atom.shell === 0) return atom.el + ' nucleus'
  if (atom.shell) return 'Electron ' + index + ' · shell ' + atom.shell
  return atom.el + ' ' + (index + 1)
}

export function atomRadius(atom: Atom, style: string) {
  if (atom.shell !== undefined) return atom.shell ? 0.065 : 0.23
  const r = metrics[atom.el]?.vdw ?? 1.5
  return style === 'spacefill' ? 0.82 * r : style === 'sticks' ? 0.14 : (0.22 * r) / 1.7
}
export const displayFormula = (s: string) =>
  s.replace(
    /([A-Z][a-z]?|[)\]])(\d+)/g,
    (_, prefix: string, n: string) => prefix + [...n].map((d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]).join(''),
  )
export const projection = ([x, y, z]: Point): Pair => [x + 0.43 * z, -y + 0.31 * z]
function base(symbol: string): Structure {
  const e = elementInfo.get(symbol)!
  return {
    id: symbol,
    name: e.name,
    formula: symbol,
    atoms: [],
    bonds: [],
    shape: '',
    angle: null,
    dipole: null,
    source: 'https://pubchem.ncbi.nlm.nih.gov/element/' + e.number,
  }
}
function site(el: string, xyz: Point): Atom {
  return { el, xyz, xy: projection(xyz), formal: 0, partial: null, pairs: null }
}
// Illustrative rings share a shallow, symmetric fan about the opening view.
// Keep adjacent tracks separate even at the seventh shell.
export function shellPoint(radius: number, phase: number, index: number, count: number): Point {
  const tilt = (index - (count - 1) / 2) * 0.075
  const y = radius * Math.sin(phase)
  return [radius * Math.cos(phase), y * Math.cos(tilt), y * Math.sin(tilt)]
}

export function atomic(symbol: string): Structure {
  const e = elementInfo.get(symbol)!,
    s = base(symbol)
  s.atoms.push({ ...site(symbol, [0, 0, 0]), shell: 0 })
  s.shellRadii = []
  const shells = e.shells ?? metrics[symbol].shells
  shells?.forEach((n, k) => {
    const r = 0.75 + 0.35 * k
    s.shellRadii!.push(r)
    for (let i = 0; i < n; i++) {
      const t = (2 * Math.PI * i) / n + k
      const x = r * Math.cos(t),
        y = r * Math.sin(t)
      s.atoms.push({
        ...site(symbol, shellPoint(r, t, k, shells.length)),
        xy: [x, -y],
        shell: k + 1,
      })
    }
  })
  s.shape =
    'Illustrative electron shells. ' +
    (shells
      ? 'Electrons per shell ' + shells.join(', ') + '. ' + (metrics[symbol].shellNote ?? '')
      : 'Shell populations not available.')
  return s
}
export function standardForm(symbol: string): Structure | undefined {
  const form = metrics[symbol]?.form
  if (!form) {
    const s = atomic(symbol)
    s.shape =
      (elementInfo.get(symbol)?.state === 'Liquid'
        ? 'Liquid at standard conditions with no repeating unit cell. '
        : 'No measured bulk structure is available in this collection. ') +
      'Showing the neutral atom. ' +
      s.shape
    return s
  }
  if (form.molecule) return structures.find((r) => r.formula === form.molecule)
  const s = base(symbol)
  s.id += '-standard'
  if (form.monatomic) {
    s.atoms = [site(symbol, [0, 0, 0])]
    s.shape = 'Monatomic gas'
    return s
  }
  if (!form.cell || !form.sites) return
  s.shape =
    form.symmetry +
    ' unit cell · ' +
    form.cell.map((p) => Math.hypot(...p).toFixed(2)).join(' × ') +
    ' Å'
  s.source = form.source ?? 'https://ase-lib.org/ase/data.html'
  s.atoms = form.sites.map((p, i) => ({ ...site(symbol, p), occupancy: form.occupancies?.[i] }))
  if (form.occupancies)
    s.shape +=
      ' · the refined cell includes partially occupied sites. Inspect a site for its occupancy.'
  const corners = Array.from({ length: 8 }, (_, mask) =>
    form.cell!.reduce<Point>(
      (p, v, k) => p.map((x, i) => x + ((mask >> k) & 1) * v[i]) as Point,
      [0, 0, 0],
    ),
  )
  s.edges = corners.flatMap((p, mask) =>
    [1, 2, 4].flatMap((bit) => (mask & bit ? [] : [[p, corners[mask | bit]] as [Point, Point]])),
  )
  return s
}
const normalizeName = (name: string) =>
  name
    .toLowerCase()
    .replace(/^.*?\s[—–]\s/, '')
    .trim()
function compositionKey(formula: string) {
  const { counts, charge } = parseFormula(formula, elements)
  return JSON.stringify([Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)), charge])
}
const compositions = new Map<string, Structure[]>()
for (const record of structures) {
  const key = compositionKey(record.formula)
  compositions.set(key, [...(compositions.get(key) ?? []), record])
}
const namedInputs: Record<string, string> = compounds
export function candidates(input: string, identity = ''): Structure[] {
  const formula = namedInputs[input.toLowerCase()] ?? input
  if (elementInfo.has(formula)) return [atomic(formula)]
  let records = structures.filter((r) => r.formula === formula)
  if (!records.length) {
    try {
      records = compositions.get(compositionKey(formula)) ?? []
      if (!records.length) {
        const { counts, charge } = parseFormula(formula, elements)
        const entries = Object.entries(counts)
        if (charge && entries.length === 1 && entries[0][1] === 1) {
          const symbol = entries[0][0]
          const ion = base(symbol)
          return [
            {
              ...ion,
              id: formula,
              name: ion.name + ' ion',
              formula,
              atoms: [{ ...site(symbol, [0, 0, 0]), formal: charge }],
              shape: 'Monatomic ion',
            },
          ]
        }
      }
    } catch {
      return []
    }
  }
  // An exact written formula takes precedence over composition-equivalent isomers.
  const name = normalizeName(identity || input)
  const named = records.filter((r) => normalizeName(r.name) === name)
  if (named.length) return named
  if (records.length === 1) return records
  if (namedInputs[name]) {
    const preset = presets.find((p) => p.formula === namedInputs[name])
    const match = records.find((r) => normalizeName(r.name) === preset?.name.toLowerCase())
    if (match) return [match]
  }
  if (records.length && formula !== records[0].formula) {
    // A written terminal group can distinguish structures with the same atom counts.
    const end = /([A-Z][a-z]?)([A-Z][a-z]?)$/.exec(formula)
    if (end) {
      const matches = records.filter((r) =>
        r.bonds.some(({ a, b }) =>
          [
            [a, b],
            [b, a],
          ].some(
            ([i, j]) =>
              r.atoms[i].el === end[1] &&
              r.atoms[j].el === end[2] &&
              r.bonds.filter((bond) => bond.a === j || bond.b === j).length === 1,
          ),
        ),
      )
      if (matches.length === 1) return matches
    }
  }
  return identity && identity !== input ? [] : records
}

const unavailable = 'Not available'
function crystalSystem(symmetry: string) {
  if (
    /^(fcc|bcc|sc|diamond)$/.test(symmetry) ||
    (/ [−-]?3 /.test(symmetry) && !symmetry.startsWith('R'))
  )
    return 'Cubic'
  if (/^(hcp|hexagonal|double hexagonal|[PIR] 6)/i.test(symmetry)) return 'Hexagonal'
  if (/^R /.test(symmetry)) return 'Trigonal'
  if (/^[PI] 4/.test(symmetry)) return 'Tetragonal'
  if (/^[PCFI] [a-z] [a-z] [a-z]$/i.test(symmetry)) return 'Orthorhombic'
  if (/^[PC] 2/.test(symmetry)) return 'Monoclinic'
  return unavailable
}
export function elementStats(symbol: string): [string, string][] {
  const e = elementInfo.get(symbol)!
  const form = metrics[symbol].form
  const lattice = (axis: number) =>
    form?.cell ? Math.hypot(...form.cell[axis]).toFixed(2) + ' Å' : unavailable
  // Coordination of the documented lattice prototype. A space group alone cannot establish it.
  const coordination: Record<string, number> = {
    bcc: 8,
    fcc: 12,
    sc: 6,
    hcp: 12,
    diamond: 4,
    'Double hexagonal close-packed': 12,
  }
  const symmetry = form?.symmetry ?? ''
  return [
    ['Lattice a', lattice(0)],
    ['Lattice c', lattice(2)],
    ['Coordination number', String(coordination[symmetry] ?? unavailable)],
    ['Crystal system', crystalSystem(symmetry)],
    ['Atomic number', String(e.number)],
    ['Period', String(e.period)],
    ['State', e.state ?? unavailable],
  ]
}
export interface Appearance {
  style: string
  lone: boolean
  angle: boolean
  polar: boolean
  length: boolean
  labels: boolean
  rotate: boolean
  vibrate: boolean
  selected: number
}
export const defaults: Appearance = {
  style: 'atoms',
  lone: true,
  angle: true,
  polar: false,
  length: false,
  labels: true,
  rotate: false,
  vibrate: false,
  selected: -1,
}
export function atomFacts(s: Structure, i: number) {
  const a = s.atoms[i],
    e = elementInfo.get(a.el)!
  if (a.shell !== undefined)
    return a.shell ? 'Electron · shell ' + a.shell : e.name + ' nucleus · ' + e.number + ' protons'
  const neighbors = s.bonds
    .filter((b) => b.a === i || b.b === i)
    .map((b) => s.atoms[b.a === i ? b.b : b.a].el)
  return [
    e.name +
      ' · atom ' +
      (i + 1) +
      (a.occupancy !== undefined
        ? ' · site occupancy ' + (a.occupancy * 100).toFixed(1) + '%'
        : ''),
    'Formal charge ' + (a.formal ?? 'Not available'),
    'Partial charge ' + (a.partial ?? 'Not available'),
    'Electronegativity ' + (e.electronegativity ?? 'Not available'),
    'Neighbours ' + (neighbors.join(', ') || 'none'),
    'Lone pairs ' + (a.pairs ?? 'Not available'),
    'Atomic weight ' + (e.weight ?? 'Not available'),
  ].join(' · ')
}

export type Reaction = {
  species: string[][]
  coefficients: number[]
  equation: string
  records?: Structure[]
}
export function reactionParts(r: Reaction) {
  let index = 0
  return r.species.map((side) =>
    side.map((formula) => {
      // Curated equations can distinguish species with identical compositions by position.
      if (r.records) {
        const record = r.records[index]
        return { formula, count: r.coefficients[index++], record, example: false }
      }
      const rows = candidates(formula)
      const example = rows.length > 1 && presets.find((p) => p.formula === formula)
      const named =
        example && rows.find((r) => normalizeName(r.name) === normalizeName(example.name))
      let record: Structure | undefined = rows.length === 1 ? rows[0] : named || undefined
      if (elementInfo.has(formula)) {
        const atom = atomic(formula)
        record = { ...atom, atoms: [{ ...atom.atoms[0], shell: undefined }], shellRadii: undefined }
      }
      return { formula, count: r.coefficients[index++], record, example: Boolean(named) }
    }),
  )
}
export function reactionGeometry(r: Reaction) {
  const sides = reactionParts(r)
  if (
    sides.flat().some((p) => !p.record) ||
    sides.flat().reduce((n, p) => n + p.count * p.record!.atoms.length, 0) > 2000
  )
    return
  const s: Structure = {
    id: r.equation,
    reaction: true,
    name: 'Reactants → Products',
    formula: r.equation,
    atoms: [],
    bonds: [],
    source: '',
    shape: 'Illustrative atom correspondence between balanced endpoints.',
    angle: null,
    dipole: null,
  }
  const examples = sides
    .flat()
    .filter((part) => part.example)
    .map((part) => part.record!.name)
  if (examples.length) s.shape += ' Example isomer: ' + [...new Set(examples)].join(', ') + '.'
  let split = 0
  sides.forEach((side, index) => {
    const copies = side.flatMap((p) => Array.from({ length: p.count }, () => p.record!))
    const cols = Math.ceil(Math.sqrt(copies.length))
    const size = Math.max(
      2.3,
      ...copies.map((c) => Math.max(...c.atoms.map((a) => Math.hypot(...a.xyz))) * 2 + 1),
    )
    copies.forEach((c, k) => {
      const offset = s.atoms.length
      const cx =
        (index ? 1 : -1) * ((cols * size) / 2 + size * 0.4) + ((k % cols) - (cols - 1) / 2) * size
      const cy = (Math.floor(k / cols) - (Math.ceil(copies.length / cols) - 1) / 2) * size
      for (const a of c.atoms) s.atoms.push({ ...a, xyz: [a.xyz[0] + cx, a.xyz[1] + cy, a.xyz[2]] })
      for (const b of c.bonds) s.bonds.push({ ...b, a: b.a + offset, b: b.b + offset })
    })
    if (!index) split = s.atoms.length
  })
  const targets = new Map<string, number[]>()
  for (let i = split; i < s.atoms.length; i++) {
    const el = s.atoms[i].el
    const list = targets.get(el) ?? []
    list.push(i)
    targets.set(el, list)
  }
  const map = s.atoms.slice(0, split).map((a) => targets.get(a.el)?.shift() ?? -1)
  if (map.some((i) => i < 0) || [...targets.values()].some((v) => v.length)) return
  return { s, map }
}
