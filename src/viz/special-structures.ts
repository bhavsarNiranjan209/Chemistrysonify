import { balanceReaction } from '../chem/reaction-balancer.ts'
import elements from '../data/elements.json' with { type: 'json' }
import snapshot from '../data/special-structures.json' with { type: 'json' }
import type { SpecialItem } from '../data/special.ts'
import { projection, type Structure, type Point } from './reference-structures.ts'

const records = new Map(snapshot.map((record) => [record.cid, record]))

export function specialStructure(cid: number, formula: string, name?: string): Structure {
  const row = records.get(cid)
  if (!row) throw new Error('Missing CID ' + cid)
  const atoms = row.atoms.map(([number, x, y, z, formal]) => {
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
  return {
    id: 'special-' + cid,
    name: name ?? row.name,
    formula,
    atoms,
    bonds,
    source: row.conformer
      ? 'https://pubchem.ncbi.nlm.nih.gov/compound/' + cid
      : 'https://cccbdb.nist.gov/expgeom2x.asp?casno=1333740',
    shape: row.conformer ? 'Computed conformer ' + row.conformer : 'NIST experimental geometry',
    angle: null,
    dipole: null,
  }
}

export function specialInputs(item: SpecialItem) {
  const { formula, cids } = item
  if (item.kind === 'element') return { formula, preferAtom: true }
  if (item.kind === 'compound')
    return { formula, records: [specialStructure(cids[0], formula, item.name)] }
  const reaction = balanceReaction(formula, elements)
  const records = reaction.species.flat().map((s, i) => specialStructure(cids[i], s))
  return {
    formula,
    reaction: { ...reaction, records },
    note: 'Net equation. The models show the starting and ending species. Intermediate steps are omitted.',
  }
}
