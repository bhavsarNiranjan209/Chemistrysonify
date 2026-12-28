import { collections } from '../data/special.ts'
import people from '../data/scientists.json' with { type: 'json' }
import playables from '../data/playables.json' with { type: 'json' }
import elements from '../data/elements.json' with { type: 'json' }
import { makeScore, noteName } from '../audio/score.ts'
import { parseFormula } from '../chem/formula-parser.ts'
import { balanceReaction } from '../chem/reaction-balancer.ts'

const names = new Map(elements.map((element) => [element.symbol, element.name]))
const examples = collections
  .flatMap((group) => group.items)
  .filter((item) => item.kind !== 'element')
  .map(({ name, formula, caption, source, cids, kind }) => ({
    name,
    formula,
    caption,
    source,
    kind,
    studio:
      'create/?' +
      new URLSearchParams({ q: formula, structure: cids.map((cid) => 'special-' + cid).join(',') }),
  }))

// Use the same reviewed IDs as the profile and Studio, including the formula they resolve to.
const historical = [
  ['antoine-lavoisier', 'combustion'],
  ['louis-pasteur', 'fermentation'],
  ['emil-fischer', 'fischer-esterification'],
  ['friedrich-wohler', 'urea-formation'],
  ['karl-hasselbalch', 'bicarbonate-equilibrium'],
  ['paul-crutzen', 'nitric-oxide-ozone'],
].map(([sci, id]) => {
  const item = people.find((p) => p.slug === sci)?.items.find((i) => i.id === id)
  const input = playables.find((p) => p.id === item?.playableRef)
  if (item?.status !== 'ready' || input?.mode !== 'reaction' || !input.formula)
    throw Error('Missing reviewed reaction ' + id)
  return {
    name: item.title,
    formula: input.formula,
    caption: item.description,
    kind: 'reaction',
    source: 'scientists/' + sci + '/#item-' + sci + '-' + id,
    studio: 'create/?' + new URLSearchParams({ sci, item: id }),
  }
})

export function listeningGuide(reactions: boolean) {
  const items = reactions
    ? [...examples.filter((i) => i.kind === 'reaction'), ...historical]
    : examples.filter((i) => i.kind === 'compound')
  const slugs = new Set<string>()
  return items
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
    .map((item) => {
      const id = item.name
        .toLowerCase()
        .replaceAll('α', 'alpha-')
        .replaceAll('β', 'beta-')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
      if (!id || slugs.has(id)) throw Error('Duplicate guide entry ' + id)
      slugs.add(id)
      const reaction = reactions ? balanceReaction(item.formula, elements) : null
      if (reaction && !reaction.isBalanced) throw Error(item.name)
      const counts = reaction?.reactants ?? parseFormula(item.formula, elements).counts
      const score = makeScore(
        counts,
        { mode: reactions ? 'reaction' : 'chord' },
        elements,
        reaction,
      )
      if (!score.length) throw Error('No score for ' + id)
      return {
        ...item,
        id,
        notes: score
          .filter((n) => !n.phase)
          .map(({ symbol, midi }) => ({
            symbol,
            element: names.get(symbol)!,
            pitch: noteName(midi),
            end: score.find((n) => n.phase === 1 && n.symbol === symbol)?.midi,
          })),
      }
    })
}
