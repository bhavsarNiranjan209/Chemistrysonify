const modes: Record<string, string> = {
  chord: 'Hear all the elements together, one note per element.',
  walk: 'Hear the atoms in sequence, one step at a time.',
  element: 'Each atomic number gives its element a three-note motif.',
  shells: 'Hear one voice for each occupied electron shell.',
  trend: 'Choose a property to hear how it changes across a series.',
  reaction: 'Hear the reactants first, then the products.',
  curve: 'Follow the shape of the selected model in pitch.',
  spectrum: 'Optical frequencies are shifted down by octaves into hearing range.',
  'energy-diagram': 'Hear how the model’s energy levels are spaced.',
}

// Translate typography only. The existing parser still validates every formula,
// and the balancer alone chooses reaction coefficients.
function cleanPaste(text: string, names: Record<string, string>) {
  const normalized = text
    .trim()
    .replace(/[\u200b\u2060\ufeff]/g, '')
    .replace(/[₀-₉]/g, (digit) => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(digit)))
    .replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹])\s*[-−+]/g, (match, digit) => digit + (match.endsWith('+') ? '⁺' : '⁻'))
    .replace(
      /\^?([⁰¹²³⁴⁵⁶⁷⁸⁹]*)\s*([⁺⁻])/g,
      (_, digits: string, sign: string) =>
        '^' + [...digits].map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(d)).join('') + (sign === '⁻' ? '-' : '+'),
    )
    .replace(/[−–—－]/g, '-')
    .replace(/＋/g, '+')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/[∙⋅•.]/g, '·')
    .replace(/<\s*[-=]+\s*>|⇄|⇆|↔/g, '⇌')
    .replace(/[-=]+\s*>|⟶|⟹|⇒|➝/g, '→')
  return normalized
    .split(/([→⇌]|\+(?!\s*(?:\+|[→⇌]|$)))/)
    .map((part, i) => {
      if (i % 2) return ' ' + part + ' '
      const name = part.trim().replace(/\s+/g, ' ')
      return Object.hasOwn(names, name.toLowerCase()) ? name : name.replace(/\s/g, '')
    })
    .join('')
    .trim()
}

export function studioInput(field: HTMLInputElement, names: Record<string, string>) {
  const note = document.querySelector<HTMLElement>('#paste-note')!
  const help = document.querySelector<HTMLElement>('#mode-help')!
  const interpretation = document.querySelector<HTMLElement>('#interpretation')!
  const presets = document.querySelectorAll<HTMLButtonElement>('#presets [data-formula]')
  const more = document.querySelector<HTMLButtonElement>('#more-presets')!
  more.addEventListener('click', () => {
    const expand = more.getAttribute('aria-expanded') !== 'true'
    more.setAttribute('aria-expanded', String(expand))
    more.textContent = expand ? 'Less' : 'More'
  })
  field.addEventListener('paste', (event) => {
    if (!event.clipboardData) return
    const raw = event.clipboardData.getData('text/plain')
    event.preventDefault()
    const start = field.selectionStart ?? 0
    const end = field.selectionEnd ?? field.value.length
    if (!raw.trim() || raw.length > field.maxLength) {
      note.textContent = 'Paste 1 to 256 characters. Your entry is unchanged.'
      return
    }
    const text = cleanPaste(raw, names)
    if (!text || field.value.length - (end - start) + text.length > field.maxLength) {
      note.textContent = 'The whole entry must fit in 256 characters. Nothing was replaced.'
      return
    }
    field.setRangeText(text, start, end, 'end')
    field.dispatchEvent(new Event('input', { bubbles: true }))
    if (text !== raw) note.textContent = 'Pasted as ' + field.value
  })
  return (mode: string, error: string) => {
    note.textContent = ''
    field.setAttribute(
      'aria-invalid',
      String(Boolean(error) && !field.disabled && mode !== 'trend'),
    )
    help.textContent = modes[mode]
    interpretation.textContent = mode === 'spectrum' ? 'Physics-based' : 'Artistic mapping'
    for (const button of presets) {
      if (!field.disabled && mode !== 'trend' && field.value === button.dataset.formula)
        button.setAttribute('aria-current', 'true')
      else button.removeAttribute('aria-current')
    }
  }
}
