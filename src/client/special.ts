import { collections, type SpecialItem } from '../data/special'
import type { mountStructurePanel } from './structure-panel'

type Viewer = ReturnType<typeof mountStructurePanel>
const normalise = (s: string) =>
  s
    .toLowerCase()
    .replace(/[₀-₉]/g, (d) => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(d)))
    .replaceAll('⁺', '+')
    .replaceAll('⁻', '-')
    .trim()

export function setupSpecial() {
  const root = document.querySelector<HTMLElement>('#special')!
  const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
    root.querySelector<T>(selector)!
  const search = get<HTMLInputElement>('#search')
  const only = get<HTMLInputElement>('#special-only')
  const elements = document.querySelector<HTMLElement>('#elements')!
  const track = get('#special-cards')
  const more = get('button#special-all')
  const previous = get<HTMLButtonElement>('[data-prev]')
  const next = get<HTMLButtonElement>('[data-next]')
  const message = get('#special-message')
  const curcumin = get('[data-curcumin]')
  const slot = get('[data-curcumin-slot]')
  const banner = get('.special-hero')
  void import('./curcumin')
    .then((module) => module.exhibit(curcumin))
    .catch(() => {
      curcumin.textContent = 'Not available'
    })
  const chips = [...root.querySelectorAll<HTMLButtonElement>('[data-category-id]')]
  const cards = [...track.querySelectorAll<HTMLElement>('.special-card')].map((card) => {
    const group = collections[Number(card.dataset.group)]
    const item = group.items[Number(card.dataset.index)]
    return {
      card,
      group,
      item,
      searchable: normalise([item.name, item.formula, item.caption, group.name].join(' ')),
    }
  })
  let category = -1
  let playing: HTMLButtonElement | undefined
  let engine: typeof import('../audio/engine') | undefined

  function stop() {
    if (!playing) return
    engine?.stop()
    playing.querySelector('span')!.textContent = 'Play'
    playing.setAttribute('aria-label', 'Play ' + playing.dataset.itemName)
    playing.removeAttribute('data-playing')
    playing = undefined
    message.textContent = ''
  }
  async function preview(item: SpecialItem, button: HTMLButtonElement) {
    const toggle = button === playing
    stop()
    if (toggle) return
    playing = button
    button.dataset.itemName = item.name
    button.querySelector('span')!.textContent = 'Stop'
    button.setAttribute('aria-label', 'Stop ' + item.name)
    button.setAttribute('data-playing', '')
    try {
      const [audio, { specialScore }] = await Promise.all([
        import('../audio/engine'),
        import('../chem/special'),
      ])
      if (playing !== button) return
      engine = audio
      await engine.play(specialScore(item), { instrument: 'bell', volume: 0.55 }, stop)
      if (playing === button) message.textContent = 'Playing ' + item.name
    } catch {
      if (playing !== button) return
      stop()
      message.textContent = 'Audio unavailable. Check browser audio permissions and try again.'
    }
  }
  // Element previews share the same output. Clear the old transport before switching.
  elements.addEventListener('click', stop)
  window.addEventListener('pagehide', stop)

  let dialog: HTMLDialogElement | undefined
  let viewer: Viewer | undefined
  async function inspect(item: SpecialItem, dimension: string) {
    stop()
    if (!dialog) {
      const template = document.querySelector<HTMLTemplateElement>('#special-template')!
      dialog = template.content.querySelector('dialog')!
      document.body.append(dialog)
      dialog.querySelector('button')!.onclick = () => dialog?.close()
      dialog.onclose = () => viewer?.hide()
    }
    const panel = dialog.querySelector<HTMLElement>('[data-reference-viewer]')!
    const context = dialog.querySelector<HTMLElement>('[data-context]')!
    dialog.querySelector('h2')!.textContent = item.name
    dialog.dataset.itemName = item.name
    context.textContent = 'Loading model…'
    dialog.showModal()
    dialog.scrollTop = 0
    try {
      const [{ mountStructurePanel }, { specialInputs }, { specialScore }] = await Promise.all([
        import('./structure-panel'),
        import('../viz/special-structures'),
        import('../chem/special'),
      ])
      if (!dialog.open || dialog.dataset.itemName !== item.name) return
      viewer ??= mountStructurePanel(panel)
      panel.querySelector<HTMLSelectElement>('[data-dimension]')!.value = dimension
      context.textContent = item.caption
      viewer.update({
        ...specialInputs(item),
        title: item.name,
        soundtrack: () => ({ score: specialScore(item), instrument: 'bell', volume: 0.55 }),
      })
    } catch {
      context.textContent = 'Model unavailable. Close and reopen to try again.'
    }
  }

  function syncArrows() {
    previous.disabled = track.scrollLeft < 2
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2
  }
  function move(direction: number) {
    const step = cards[1].card.offsetLeft - cards[0].card.offsetLeft
    const size = Math.max(1, Math.round(track.clientWidth / step))
    track.scrollBy({
      left: direction * size * step,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }
  previous.onclick = () => move(-1)
  next.onclick = () => move(1)
  track.addEventListener('scroll', syncArrows)
  new ResizeObserver(syncArrows).observe(track)

  function render() {
    stop()
    const query = normalise(search.value)
    const featured = !only.checked && category === -1 && !query
    const selected = collections[category]
    elements.hidden = only.checked
    track.classList.toggle('is-featured', featured)
    chips.forEach((chip, i) => chip.setAttribute('aria-pressed', String(i === category)))
    let count = 0
    cards.forEach(({ card, group, searchable }) => {
      card.hidden = featured
        ? card.dataset.index !== '0'
        : Boolean(
            (selected && selected !== group) ||
            (!searchable.includes(query) && !normalise(card.textContent ?? '').includes(query)),
          )
      if (!card.hidden) count++
    })
    const destination = slot.hidden ? banner : slot
    if (curcumin.parentElement !== destination) destination.append(curcumin)
    get('#special-heading').textContent = featured
      ? 'Featured'
      : (selected?.name ?? 'Special Chemistry') + ' · ' + count
    get('#special-empty').hidden = Boolean(count)
    get('.special-arrows').hidden = !featured
    more.textContent = featured
      ? 'View all ' + cards.length
      : query || selected
        ? 'Clear filters'
        : 'Show featured'
    track.scrollLeft = 0
    syncArrows()
  }
  search.addEventListener('input', render)
  document.addEventListener('localechange', render)
  only.onchange = render
  get('#jump-elements').onclick = () => {
    only.checked = false
    render()
  }
  chips.forEach((chip, i) => {
    chip.onclick = () => {
      category = category === i ? -1 : i
      render()
    }
  })
  more.onclick = () => {
    if (category !== -1 || search.value.trim()) {
      category = -1
      search.value = ''
      search.dispatchEvent(new Event('input'))
    } else {
      only.checked = !only.checked
      render()
    }
  }
  cards.forEach(({ item, card }) => {
    card.onclick = (event) => {
      const button = (event.target as Element).closest<HTMLButtonElement>('[data-action]')
      if (!button) return
      const action = button.dataset.action!
      if (action === 'play') void preview(item, button)
      else void inspect(item, action)
    }
  })
  render()
}
