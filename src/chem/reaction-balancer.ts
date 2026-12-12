import { English } from '../i18n/en.js'
import { parseFormula, type Counts, type ElementIdentity } from './formula-parser.ts'
const abs = (n: bigint) => (n < 0n ? -n : n)
function gcd(a: bigint, b: bigint) {
  a = abs(a)
  b = abs(b)
  while (b) [a, b] = [b, a % b]
  return a
}
const lcm = (a: bigint, b: bigint) => abs((a / gcd(a, b)) * b)
// Fraction-free integer elimination keeps exact atom and charge conservation.
function positiveKernel(input: number[][]) {
  const a = input.map((r) => r.map(BigInt))
  const columns = a[0].length,
    pivots: number[] = []
  for (let j = 0; j < columns && pivots.length < a.length; j++) {
    const p = pivots.length
    const k = a.findIndex((r, i) => i >= p && r[j] !== 0n)
    if (k < 0) continue
    ;[a[p], a[k]] = [a[k], a[p]]
    for (let i = 0; i < a.length; i++) {
      if (i === p || !a[i][j]) continue
      const factor = a[i][j],
        lead = a[p][j]
      const row = a[i].map((v, c) => v * lead - a[p][c] * factor)
      const divisor = row.reduce(gcd, 0n) || 1n
      a[i] = row.map((v) => v / divisor)
    }
    pivots.push(j)
  }
  const free = Array.from({ length: columns }, (_, i) => i).filter((i) => !pivots.includes(i))
  if (free.length !== 1)
    throw Error(free.length ? English.chemistry.ambiguous : English.chemistry.impossible)
  const out = Array<bigint>(columns).fill(0n)
  out[free[0]] = pivots.reduce((d, j, i) => lcm(d, a[i][j]), 1n)
  pivots.forEach((j, i) => {
    out[j] = (-a[i][free[0]] * out[free[0]]) / a[i][j]
  })
  const divisor = out.reduce(gcd, 0n)
  return out.map((v) => {
    const n = Number(v / divisor)
    if (!Number.isSafeInteger(n) || n <= 0 || n > 1000000) throw Error(English.chemistry.positive)
    return n
  })
}
export const hasArrow = (s: string) => /<->|->|→|⇌|↔/.test(s)
export function balanceReaction(
  text: string,
  elements: readonly ElementIdentity[],
  compounds: Record<string, string> = {},
) {
  if (text.length > 256) throw Error(English.chemistry.longEquation)
  const sides = text.split(/<->|->|→|⇌|↔/)
  if (sides.length !== 2) throw Error(English.chemistry.arrow)
  // A plus ending a charge is followed by either another plus separator or the end of a side.
  const lists = sides.map((side) =>
    side
      .trim()
      .split(/\+(?!\s*(?:\+|$))/)
      .map((s) => {
        const match = /^(?:(\d+)\s*)?(.+)$/.exec(s.trim())
        if (!match) throw Error(English.chemistry.side)
        const coefficient = Number(match[1] || 1)
        if (coefficient < 1 || coefficient > 1000000) throw Error(English.chemistry.coefficient)
        return { ...parseFormula(match[2], elements, compounds), coefficient }
      }),
  )
  const entries = lists.flat()
  if (entries.length > 24) throw Error(English.chemistry.species)
  const symbols = [...new Set(entries.flatMap((e) => Object.keys(e.counts)))]
  const matrix = symbols.map((s) =>
    entries.map((e, i) => (e.counts[s] || 0) * (i < lists[0].length ? 1 : -1)),
  )
  if (entries.some((e) => e.charge))
    matrix.push(entries.map((e, i) => e.charge * (i < lists[0].length ? 1 : -1)))
  const supplied = entries.map((e) => e.coefficient)
  const isBalanced = matrix.every((row) => row.reduce((s, v, i) => s + v * supplied[i], 0) === 0)
  // Already-balanced equations can have multiple independent solutions; retain the user's proportions.
  const coefficients = isBalanced ? supplied : positiveKernel(matrix)
  let cursor = 0
  const totals: Counts[] = [{}, {}]
  const parts = lists.map((entries, side) =>
    entries
      .map((e) => {
        const n = coefficients[cursor++]
        for (const [s, count] of Object.entries(e.counts))
          totals[side][s] = (totals[side][s] || 0) + n * count
        return (n === 1 ? '' : n) + e.formula
      })
      .join(' + '),
  )
  const arrow = /<->|⇌|↔/.test(text) ? ' ⇌ ' : ' → '
  return {
    isBalanced,
    equation: parts.join(arrow),
    species: lists.map((side) => side.map((entry) => entry.formula)),
    reactants: totals[0],
    products: totals[1],
    coefficients,
  }
}
