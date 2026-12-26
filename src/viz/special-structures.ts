import { balanceReaction } from '../chem/reaction-balancer.ts'
import elements from '../data/elements.json' with { type: 'json' }
import snapshot from '../data/special-structures.json' with { type: 'json' }
import { collections, type SpecialItem } from '../data/special.ts'
import { projection, structures, type Structure, type Point } from './reference-structures.ts'

const records = new Map(snapshot.map((record) => [record.cid, record]))

export function specialStructure(cid: number, formula: string, name?: string): Structure {
  const row = records.get(cid)
  if (!row) throw new Error('Missing CID ' + cid)
  const atoms: Structure['atoms'] = row.atoms.map(([number, x, y, z, formal]) => {
    const xyz: Point = [x, y, z]
    return {
      el: elements[number - 1].symbol,
      xyz,
      xy: projection(xyz),
      formal,
      pairs: null,
      partial: null,
    }
  })
  const bonds = row.bonds.map(([a, b, order]) => ({
    a,
    b,
    order,
    kind: 'covalent',
    stereo: '',
    length: Math.hypot(...atoms[a].xyz.map((v, i) => v - atoms[b].xyz[i])),
  }))
  // For a three-site molecule the two recorded bonds identify a unique
  // angle. Measure this conformer, retaining its original indices and CID.
  let angle: Structure['angle'] = null
  if (atoms.length === 3 && bonds.length === 2) {
    const v = atoms.findIndex((_, i) => bonds.every((b) => b.a === i || b.b === i))
    if (v >= 0) {
      const [a, b] = bonds.map((b) => (b.a === v ? b.b : b.a))
      const u = atoms[a].xyz.map((x, i) => x - atoms[v].xyz[i])
      const w = atoms[b].xyz.map((x, i) => x - atoms[v].xyz[i])
      const cos = u.reduce((sum, x, i) => sum + x * w[i], 0) / (bonds[0].length * bonds[1].length)
      angle = {
        ids: [a, v, b],
        degrees: Math.round((1800 * Math.acos(Math.min(1, Math.max(-1, cos)))) / Math.PI) / 10,
      }
    }
  }
  // Reuse reviewed lone-pair counts only for an unambiguous small
  // connectivity match, including bond orders and both formal charges.
  if (atoms.length <= 5) {
    const signature = (sites: Structure['atoms'], links: Structure['bonds'], i: number) =>
      JSON.stringify([
        sites[i].el,
        sites[i].formal,
        links
          .filter((b) => b.a === i || b.b === i)
          .map((b) => {
            const other = sites[b.a === i ? b.b : b.a]
            return [other.el, other.formal, b.order, b.kind]
          })
          .sort(),
      ])
    const keys = atoms.map((_, i) => signature(atoms, bonds, i))
    const key = JSON.stringify([...keys].sort())
    const matches = structures.filter(
      (s) =>
        s.formula === formula &&
        s.atoms.length === atoms.length &&
        JSON.stringify(s.atoms.map((_, i) => signature(s.atoms, s.bonds, i)).sort()) === key,
    )
    if (matches.length === 1) {
      const s = matches[0]
      atoms.forEach((atom, i) => {
        const sites = s.atoms.filter((_, j) => signature(s.atoms, s.bonds, j) === keys[i])
        if (sites.every((a) => a.pairs === sites[0].pairs)) atom.pairs = sites[0].pairs
      })
    }
  }
  return {
    id: 'special-' + cid,
    name: name ?? row.name,
    formula,
    atoms,
    bonds,
    source: row.conformer
      ? 'https://pubchem.ncbi.nlm.nih.gov/compound/' + cid
      : 'https://cccbdb.nist.gov/expgeom2x.asp?casno=1333740',
    shape:
      (row.conformer ? 'Computed conformer ' + row.conformer : 'NIST experimental geometry') +
      (angle ? ' · Angle calculated from these coordinates' : '') +
      (atoms.some((a) => a.pairs) ? ' · Lone pairs from the matching reference structure' : ''),
    angle,
    dipole: null,
  }
}

// A shared formula alone cannot distinguish isomers. Only accept an exact Library pair.
export function sharedCompound(id: string, formula: string): Structure | undefined {
  for (const { items } of collections) {
    const item = items.find(
      (i) => i.kind === 'compound' && i.formula === formula && 'special-' + i.cids[0] === id,
    )
    if (item) return specialStructure(item.cids[0], item.formula, item.name)
  }
}

// Older Library shares carried just the canonical equation and a display subject.
// Never assemble species from arbitrary URL IDs or guess between catalog entries.
export function sharedReaction(ids: string | null, equation: string) {
  const matches = collections
    .flatMap((group) => group.items)
    .filter(
      (item) =>
        item.kind === 'reaction' &&
        item.formula === equation &&
        (ids === null || item.cids.map((cid) => 'special-' + cid).join(',') === ids),
    )
  if (matches.length !== 1) return
  const item = matches[0]
  return { ...specialReaction(item), title: item.name }
}

function specialReaction({ formula, cids }: SpecialItem) {
  const reaction = balanceReaction(formula, elements)
  const records = reaction.species.flat().map((s, i) => specialStructure(cids[i], s))
  return { ...reaction, records }
}

export function specialInputs(item: SpecialItem) {
  const { formula, cids } = item
  if (item.kind === 'element') return { formula, preferAtom: true }
  if (item.kind === 'compound')
    return { formula, records: [specialStructure(cids[0], formula, item.name)] }
  return {
    formula,
    reaction: specialReaction(item),
    note: 'Net equation. The models show the starting and ending species. Intermediate steps are omitted.',
  }
}
