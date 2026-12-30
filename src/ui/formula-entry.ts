import { formulaCase, plainDigits, subscriptCounts } from '../chem/formula-case'
import type { ElementIdentity } from '../chem/formula-parser'

export function formulaEntry(
  field: HTMLInputElement,
  elements: readonly ElementIdentity[],
  compounds: Record<string, string>,
) {
  const known = new Set(elements.map((e) => e.symbol))
  const names = new Set([...elements.map((e) => e.name.toLowerCase()), ...Object.keys(compounds)])
  let original = ''
  let displayed = ''
  function format() {
    const value = plainDigits(field.value)
    if (displayed === field.value) return
    const start = field.selectionStart ?? value.length
    const end = field.selectionEnd ?? start
    // Recover the original casing of the unchanged prefix as the user types.
    // This lets 'co' grow into 'co2' even after the field has displayed 'Co'.
    const prior = plainDigits(displayed)
    original = value.startsWith(prior) ? original + value.slice(prior.length) : value
    displayed = original.replace(/[A-Za-z][A-Za-z0-9]*/g, (part) =>
      names.has(part.toLowerCase()) ? part : formulaCase(part, known, compounds),
    )
    displayed = subscriptCounts(displayed)
    if (field.value !== displayed) {
      const direction = field.selectionDirection ?? 'none'
      field.value = displayed
      field.setSelectionRange(start, end, direction)
    }
  }
  field.addEventListener('input', (event) => {
    if (!(event instanceof InputEvent && event.isComposing)) format()
  })
  field.addEventListener('compositionend', format)
  format()
  return format
}
