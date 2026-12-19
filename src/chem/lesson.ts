import { parseFormula } from './formula-parser.ts'
import { balanceReaction, hasArrow } from './reaction-balancer.ts'
import { reactionParts, type Structure } from '../viz/reference-structures.ts'
import elements from '../data/elements.json' with { type: 'json' }
import compounds from '../data/compounds.json' with { type: 'json' }

export const haber = 'N2 + 3H2 ⇌ 2NH3'

export function readLesson(value: string) {
  const raw = value.trim()
  const reaction = hasArrow(raw) ? balanceReaction(raw, elements, compounds) : null
  const identity = Object.hasOwn(compounds, raw.toLowerCase()) ? raw : ''
  const { counts, formula } = reaction
    ? { counts: reaction.reactants, formula: reaction.equation }
    : parseFormula(raw, elements, compounds)
  return { counts, formula, identity, reaction }
}

export type Lesson = ReturnType<typeof readLesson>

// A pair of bonded sites counts once, even for O=O. Never turn cell
// contacts or an unknown bond order into a single covalent bond.
function connections(parts: { record?: Structure; count: number }[]) {
  const pairs = new Map<string, number>()
  for (const { record, count } of parts) {
    if (!record || record.edges?.length) return
    for (const bond of record.bonds) {
      if (bond.kind !== 'covalent' || !bond.order || ![1, 2, 3].includes(bond.order)) return
      const names = [record.atoms[bond.a].el, record.atoms[bond.b].el].sort()
      const pair = names.join(['', '–', '=', '≡'][bond.order])
      pairs.set(pair, (pairs.get(pair) ?? 0) + count)
    }
  }
  return (
    Array.from(pairs, ([pair, count]) => (count === 1 ? pair : count + ' × ' + pair)).join(' + ') ||
    '0'
  )
}

export function lessonBonds(lesson: Lesson, model?: Structure) {
  if (lesson.reaction) return reactionParts(lesson.reaction).map(connections)
  // An element's bulk display may represent a different number of sites.
  if (model && Object.values(lesson.counts).reduce((a, b) => a + b, 0) !== model.atoms.length)
    return [undefined]
  return [connections([{ record: model, count: 1 }])]
}
