import { makeScore } from '../audio/score.ts'
import { parseFormula } from './formula-parser.ts'
import { balanceReaction } from './reaction-balancer.ts'
import type { SpecialItem } from '../data/special.ts'
import elements from '../data/elements.json' with { type: 'json' }

export function specialScore(item: SpecialItem) {
  const duration = 3
  if (item.kind === 'reaction') {
    const reaction = balanceReaction(item.formula, elements)
    if (!reaction.isBalanced) throw Error('Unbalanced equation: ' + item.name)
    return makeScore(reaction.reactants, { mode: 'reaction', duration }, elements, reaction)
  }
  const { counts } = parseFormula(item.formula, elements)
  const mode = item.kind === 'element' ? 'element' : 'chord'
  return makeScore(counts, { mode, duration }, elements)
}
