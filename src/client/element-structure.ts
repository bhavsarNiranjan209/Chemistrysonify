import { mountStructurePanel } from './structure-panel'
import { balanceReaction, hasArrow } from '../chem/reaction-balancer'
import { parseFormula } from '../chem/formula-parser'
import { candidates, reactionParts, structures } from '../viz/reference-structures'
import elements from '../data/elements.json'
import compounds from '../data/compounds.json'

interface Selection {
  formula?: string
  identity?: string
  choices?: string[]
  equation?: string
  unavailable?: string
  preferAtom?: boolean
}
function bindDisclosure(details: HTMLDetailsElement) {
  const data: Selection = JSON.parse(details.dataset.input!)
  const panel = mountStructurePanel(details.querySelector('[data-reference-viewer]')!)
  function resolve() {
    if (data.formula || data.choices?.length) return data
    const components = new Set<(typeof structures)[number]>()
    if (data.equation) {
      try {
        if (hasArrow(data.equation)) {
          // The manuscript also writes monatomic ion charges as a numeral before the sign.
          const equation = data.equation.replace(
            /\b([A-Z][a-z]?)(\d+)([+-])(?=\s*(?:\+|->|→|$))/g,
            (term, symbol, charge, sign) =>
              elements.some((e) => e.symbol === symbol) ? symbol + '^' + charge + sign : term,
          )
          const reaction = balanceReaction(equation, elements, compounds)
          const parts = reactionParts(reaction).flat()
          if (parts.every((part) => part.record)) return { reaction }
          for (const part of parts) if (part.record) components.add(part.record)
        } else {
          const terms = data.equation
            .split(',')
            .map((part) => parseFormula(part.trim(), elements, compounds).formula)
          if (terms.length === 1) return { formula: terms[0], identity: data.identity }
          if (terms.every((term) => elements.some((e) => e.symbol === term)))
            return { choices: terms }
        }
      } catch {
        // A written equation may name some known species without defining both endpoints.
        if (hasArrow(data.equation)) {
          for (const term of data.equation.split(/<->|->|→|⇌|↔|;|\s+\+\s+/)) {
            const name = term.trim().replace(/^\d+\s*/, '')
            const named = structures.filter((s) => s.name.toLowerCase() === name.toLowerCase())
            const rows = named.length ? named : candidates(name)
            if (rows.length === 1) components.add(rows[0])
          }
        }
      }
    }
    const words = (data.identity ?? '').toLowerCase().split(/[^\p{L}\p{N}]+/u)
    for (const record of structures) {
      const name = record.name
        .split(/\s[—–]\s/)
        .at(-1)!
        .toLowerCase()
      if (words.includes(name)) components.add(record)
    }
    if (components.size)
      return {
        records: [...components],
        note: 'Named components. A verified structure for the complete item is not available.',
      }
    const members = elements.filter((e) => words.includes(e.category.toLowerCase()))
    if (members.length)
      return { choices: members.map((e) => e.symbol), note: 'Elements in the named family.' }
    return { error: 'Structure not available. ' + (data.unavailable ?? '') }
  }
  const input = resolve()
  const item = details.closest<HTMLElement>('[data-status]')
  const scientist = details
    .closest('[data-scientist-profile]')
    ?.querySelector('.profile-name')
    ?.textContent?.trim()
  return () => {
    const status = details.querySelector<HTMLElement>('[data-load-error]')
    if (status) status.textContent = ''
    if (details.open)
      panel.update({
        ...input,
        scientist,
        title: item?.querySelector('.work-name')?.textContent?.trim(),
        readOnly: !!item && item.dataset.status !== 'ready',
      })
    else panel.hide()
  }
}

const mounted = new WeakMap<HTMLDetailsElement, () => void>()
function mountDisclosures() {
  for (const details of document.querySelectorAll<HTMLDetailsElement>(
    '[data-structure-disclosure]',
  )) {
    if (mounted.has(details)) continue
    let update: (() => void) | undefined
    const toggle = () => {
      if (details.open) update ??= bindDisclosure(details)
      update?.()
    }
    mounted.set(details, toggle)
    details.addEventListener('toggle', toggle)
    if (details.open) toggle()
  }
}
document.addEventListener('structure-disclosures-added', mountDisclosures)
mountDisclosures()
