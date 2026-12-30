import { English } from '../i18n/en.js'
import { formulaCase, plainDigits } from './formula-case.ts'
const superscript = '⁰¹²³⁴⁵⁶⁷⁸⁹'
export type Counts = Record<string, number>
export type ElementIdentity = { name: string; symbol: string }
const checked = (n: number) => {
  if (!Number.isSafeInteger(n) || n < 1 || n > 1000000) throw Error(English.chemistry.invalidCount)
  return n
}
export function parseFormula(
  input: string,
  elements: readonly ElementIdentity[],
  compounds: Record<string, string> = {},
) {
  let source = String(input).trim()
  if (!source || source.length > 256) throw Error(English.chemistry.invalidLength)
  const lower = source.toLowerCase()
  const name = elements.find((e) => e.name.toLowerCase() === lower)
  if (name) source = name.symbol
  else if (Object.hasOwn(compounds, lower)) source = compounds[lower]
  const known = new Set(elements.map((e) => e.symbol))
  return parseWrittenFormula(formulaCase(plainDigits(source), known, compounds), known)
}

// Curated equations are evidence for element links. Never infer symbols from prose.
export function parseWrittenFormula(source: string, known: ReadonlySet<string>) {
  if (!source || source.length > 256) throw Error(English.chemistry.invalidLength)
  const normalized = plainDigits(source).replace(
    /([⁰¹²³⁴⁵⁶⁷⁸⁹]*)([⁺⁻])$/,
    (_, n, s) => '^' + [...n].map((c) => superscript.indexOf(c)).join('') + (s === '⁺' ? '+' : '-'),
  )
  let formula = normalized.replace(/\s/g, '')
  const chargeText = /(?:\^(\d*))?([+-])$/.exec(formula)
  const charge = chargeText
    ? checked(Number(chargeText[1] || 1)) * (chargeText[2] === '+' ? 1 : -1)
    : 0
  if (chargeText) formula = formula.slice(0, chargeText.index)
  const counts: Counts = {}
  const add = (out: Counts, entries: Counts, factor: number) => {
    for (const [symbol, n] of Object.entries(entries))
      out[symbol] = checked((out[symbol] || 0) + n * factor)
  }
  for (const [partIndex, part] of formula.split(/[·.]/).entries()) {
    let i = 0
    function integer() {
      const m = /^\d+/.exec(part.slice(i))
      if (!m) return 1
      i += m[0].length
      return checked(Number(m[0]))
    }
    const factor = partIndex ? integer() : 1
    function group(end = '', depth = 0) {
      if (depth > 24) throw Error(English.chemistry.tooDeep)
      const out: Counts = {}
      while (i < part.length && part[i] !== end) {
        if (part[i] === '(' || part[i] === '[') {
          const close = part[i++] === '(' ? ')' : ']'
          const inner = group(close, depth + 1)
          if (part[i++] !== close) throw Error(English.chemistry.brackets)
          add(out, inner, integer())
        } else {
          const match = /^[A-Z][a-z]?/.exec(part.slice(i))
          if (!match || !known.has(match[0])) throw Error(English.chemistry.symbol)
          i += match[0].length
          add(out, { [match[0]]: 1 }, integer())
        }
      }
      if (!Object.keys(out).length) throw Error(English.chemistry.empty)
      return out
    }
    add(counts, group(), factor)
  }
  return { formula: normalized, counts, charge }
}
