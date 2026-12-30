import { parseWrittenFormula, type ElementIdentity } from '../chem/formula-parser.ts'

export function elementChips(
  items: readonly { equation: string | null }[],
  elements: readonly ElementIdentity[],
) {
  // The general parser also accepts element names. Here only written symbols are evidence.
  const identities = new Set(elements.map(({ symbol }) => symbol))
  const symbols = new Set<string>()
  for (const { equation } of items) {
    if (!equation) continue
    // Only accept a complete written formula, list or reaction. Ignore prose and incomplete items.
    const sides = equation.split(/<->|->|→|⇌|↔/)
    if (sides.length > 2) continue
    const species = sides.flatMap((side) => side.trim().split(/,|\+(?!\s*(?:\+|$))/))
    try {
      const parsed = species.map((term) => {
        const formula = term.trim().replace(/^\d+\s*/, '')
        return Object.keys(parseWrittenFormula(formula, identities).counts)
      })
      for (const symbol of parsed.flat()) symbols.add(symbol)
    } catch {
      continue
    }
    if (symbols.size >= 5) break
  }
  return [...symbols].slice(0, 5)
}
