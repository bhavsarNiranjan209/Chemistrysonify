import type { Counts } from './formula-parser.ts'
export function composition(
  counts: Counts,
  elements: readonly { symbol: string; weight: number | null }[],
) {
  const rows = Object.entries(counts).map(([symbol, count]) => {
    const weight = elements.find((e) => e.symbol === symbol)?.weight
    return { symbol, count, mass: weight == null ? null : weight * count }
  })
  const total = rows.every((r) => r.mass != null)
    ? rows.reduce((s, r) => s + (r.mass ?? 0), 0)
    : null
  return {
    total,
    rows: rows.map((r) => ({
      ...r,
      percent: total && r.mass !== null ? (r.mass / total) * 100 : null,
    })),
  }
}
