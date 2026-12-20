import elements from '../data/elements.json' with { type: 'json' }
import heavy from '../../scripts/viewer-sources/orbitals.json' with { type: 'json' }

export interface Subshell {
  n: number
  l: number
  type: string
  count: number
}

export function expandConfiguration(configuration: string): Subshell[] {
  const core = configuration.match(/^\[([A-Z][a-z]?)\]/)
  const base = core && elements.find((e) => e.symbol === core[1] && e.group === 18)
  if (core && !base?.configuration) throw Error('invalid noble gas core')
  const result = base?.configuration ? expandConfiguration(base.configuration) : []
  for (const token of configuration
    .slice(core?.[0].length ?? 0)
    .trim()
    .split(/\s+/)) {
    const match = /^([1-7])([spdf])(\d{1,2})$/.exec(token)
    if (!match) throw Error('invalid subshell')
    const [, index, type, population] = match
    const n = Number(index),
      l = 'spdf'.indexOf(type),
      count = Number(population)
    if (
      l >= n ||
      count < 1 ||
      count > 2 * (2 * l + 1) ||
      result.some((s) => s.n === n && s.l === l)
    )
      throw Error('invalid subshell')
    result.push({ n, l, type, count })
  }
  return result.sort((a, b) => a.n - b.n || a.l - b.l)
}

export function orbitalData(symbol: string) {
  const element = elements.find((e) => e.symbol === symbol)
  if (!element) throw Error('invalid element')
  const source = element.configuration ?? heavy[symbol as keyof typeof heavy]
  const configuration = source.replace(/\s+\(\w+\)$/, '')
  const subshells = expandConfiguration(configuration)
  const shells = Array.from({ length: subshells.at(-1)!.n }, (_, i) =>
    subshells.filter((s) => s.n === i + 1).reduce((sum, s) => sum + s.count, 0),
  )
  if (
    shells.reduce((sum, n) => sum + n, 0) !== element.number ||
    (element.shells && element.shells.join() !== shells.join())
  )
    throw Error('invalid shell population')
  const qualification = source.endsWith('(predicted)')
    ? 'Predicted configuration'
    : source.endsWith('(calculated)')
      ? 'Calculated configuration'
      : element.number >= 103
        ? 'Model-dependent configuration'
        : ''
  const reference =
    symbol === 'Lr'
      ? 'https://physics.nist.gov/cgi-bin/Elements/elInfo.pl?context=frames&element=103'
      : 'https://pubchem.ncbi.nlm.nih.gov/element/' + element.number
  return { element: { ...element, configuration, shells }, subshells, qualification, reference }
}
export type OrbitalData = ReturnType<typeof orbitalData>

export function notation(s: Subshell) {
  return s.n + s.type + String(s.count).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)])
}
