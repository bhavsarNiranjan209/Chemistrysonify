import { parseFormula } from '../chem/formula-parser.ts'
import { balanceReaction } from '../chem/reaction-balancer.ts'
import { collections, type SpecialItem } from '../data/special.ts'
import elements from '../data/elements.json' with { type: 'json' }
import snapshot from '../data/special-structures.json' with { type: 'json' }

const allowed = new Set([
  'pubchem.ncbi.nlm.nih.gov',
  'edu.rsc.org',
  'pubs.rsc.org',
  'goldbook.iupac.org',
  'cccbdb.nist.gov',
])

function identity(formula: string) {
  const { counts, charge } = parseFormula(formula, elements)
  return JSON.stringify([Object.entries(counts).sort(), charge])
}

// Preserve the reviewed structure IDs, including the order of every reaction species.
export function createPath({ kind, formula, cids }: SpecialItem) {
  const params: Record<string, string> =
    kind === 'element'
      ? { el: formula }
      : { q: formula, structure: cids.map((cid) => 'special-' + cid).join(',') }
  return 'create/?' + new URLSearchParams(params)
}

export function validateSpecial(groups = collections, rows = snapshot) {
  const names = new Set<string>()
  const byID = new Map(rows.map((row) => [row.cid, row]))
  if (byID.size !== rows.length) throw Error('Duplicate Special Chemistry CID')
  rows.forEach(({ cid, conformer, atoms, bonds, formula }) => {
    const composition = atoms.map(([n]) => elements[n - 1].symbol).join('')
    const charge = atoms.reduce((q, a) => q + a[4], 0)
    const suffix = charge ? '^' + Math.abs(charge) + (charge > 0 ? '+' : '-') : ''
    if (
      (cid === 783 ? conformer !== null : !conformer) ||
      !atoms.every((a) => a.length === 5 && a.every(Number.isFinite)) ||
      !bonds.length ||
      !bonds.every(([a, b, o]) => atoms[a] && atoms[b] && a !== b && [1, 2, 3].includes(o)) ||
      identity(composition + suffix) !== identity(formula)
    )
      throw Error('Invalid geometry for CID ' + cid)
  })
  groups
    .flatMap((group) => group.items)
    .forEach((item) => {
      const url = new URL(item.source)
      if (
        url.protocol !== 'https:' ||
        !allowed.has(url.hostname) ||
        !item.name ||
        names.has(item.name)
      )
        throw Error('Invalid source or duplicate entry: ' + item.name)
      names.add(item.name)
      if (item.kind === 'element') {
        if (!elements.some((e) => e.symbol === item.formula && e.name === item.name && e.shells))
          throw Error('Missing element: ' + item.name)
        return
      }
      const reaction = item.kind === 'reaction' ? balanceReaction(item.formula, elements) : null
      const formulas = reaction?.species.flat() ?? [item.formula]
      if (
        reaction?.isBalanced === false ||
        formulas.length !== item.cids.length ||
        formulas.some((f, i) => {
          const record = byID.get(item.cids[i])
          return !record || identity(f) !== identity(record.formula)
        })
      )
        throw Error('NEEDS DATA — check identity or equation: ' + item.name)
    })
}
