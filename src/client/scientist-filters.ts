type Group = 'field' | 'era' | 'type'
const groups: Group[] = ['field', 'era', 'type']
type Choices = Record<Group, string[]>
type State = Choices & { q: string; sort: string; view: string }
type Person = {
  number: number
  year: number
  ready: number
  name: string
  era: string
  fields: string[]
  types: string[]
}
export function readDirectory(params: URLSearchParams, choices: Choices): State {
  const group = (key: Group) => choices[key].filter((v) => params.getAll(key).includes(v))
  return {
    q: params.get('q') ?? '',
    field: group('field'),
    era: group('era'),
    type: group('type'),
    sort: ['ready', 'name'].includes(params.get('sort') ?? '') ? params.get('sort')! : 'time',
    view: params.get('view') === 'table' ? 'table' : 'cards',
  }
}
export function writeDirectory(state: State, params = new URLSearchParams()) {
  for (const key of ['q', ...groups, 'sort', 'view']) params.delete(key)
  if (state.q) params.set('q', state.q)
  for (const key of groups) for (const v of state[key]) params.append(key, v)
  if (state.sort !== 'time') params.set('sort', state.sort)
  if (state.view !== 'cards') params.set('view', state.view)
  return params
}
const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()
export function matchesPerson(p: Person, state: State) {
  return (
    norm(p.name).includes(norm(state.q)) &&
    (!state.era.length || state.era.includes(p.era)) &&
    (!state.field.length || state.field.some((v) => p.fields.includes(v))) &&
    (!state.type.length || state.type.some((v) => p.types.includes(v)))
  )
}
export function comparePeople(a: Person, b: Person, sort: string) {
  return (
    (sort === 'ready' ? b.ready - a.ready : 0) ||
    (sort === 'name' ? 0 : a.year - b.year) ||
    a.name.localeCompare(b.name) ||
    a.number - b.number
  )
}
export function mountFilters(bar: HTMLElement) {
  const find = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
  const list = find('scientist-list'),
    grid = find('scientist-table'),
    search = find<HTMLInputElement>('scientist-query'),
    sort = find<HTMLSelectElement>('directory-sort'),
    toggle = find('filters-toggle'),
    random = find<HTMLButtonElement>('random-scientist'),
    chips = find('active-filters'),
    empty = find('empty-state')
  const cards = Array.from(list.querySelectorAll<HTMLElement>('[data-person]'), (el) => {
    const d = el.dataset
    return {
      el,
      profile: el.querySelector<HTMLAnchorElement>('a[data-open-scientist]')!,
      number: Number(d.number),
      year: Number(d.year),
      name: d.name!,
      era: d.era!,
      fields: d.fields!.split('|'),
      types: d.types!.split('|'),
      ready: Number(d.ready),
    }
  })
  const inputs = Array.from(bar.querySelectorAll<HTMLInputElement>('input[type=checkbox]'))
  const fieldButtons = Array.from(bar.querySelectorAll<HTMLButtonElement>('button[data-field]'))
  const choices = {
    field: fieldButtons.map((b) => b.dataset.field!),
    era: inputs.filter((i) => i.name === 'era').map((i) => i.value),
    type: inputs.filter((i) => i.name === 'type').map((i) => i.value),
  }
  const tiles = Array.from(grid.querySelectorAll<HTMLAnchorElement>('a'))
  const viewButtons = Array.from(bar.querySelectorAll<HTMLButtonElement>('[data-view]'))
  const clear = bar.querySelector<HTMLButtonElement>('[data-clear-all]')!,
    clearSearch = bar.querySelector<HTMLButtonElement>('[data-clear-query]')!
  const all = bar.querySelector<HTMLButtonElement>('[data-all]')!
  const motion = matchMedia('(prefers-reduced-motion:reduce)')
  let state = readDirectory(new URLSearchParams(location.search), choices)
  const defaults = () => readDirectory(new URLSearchParams(), choices)
  document.addEventListener('localechange', () => render(false))
  function syncControls() {
    search.value = state.q
    sort.value = state.sort
    sort.disabled = state.view === 'table'
    all.setAttribute('aria-pressed', String(!state.field.length))
    for (const b of fieldButtons)
      b.setAttribute('aria-pressed', String(state.field.includes(b.dataset.field!)))
    for (const b of viewButtons)
      b.setAttribute('aria-pressed', String(state.view === b.dataset.view))
    for (const input of inputs) input.checked = state[input.name as Group].includes(input.value)
  }
  function render(animate = true) {
    const table = state.view === 'table'
    const before = new Map<HTMLElement, DOMRect>()
    if (animate && !motion.matches && !table && !list.hidden)
      for (const { el } of cards) {
        if (el.hidden) continue
        const rect = el.getBoundingClientRect()
        if (rect.bottom > 0 && rect.top < innerHeight) before.set(el, rect)
      }
    const numbers = new Set(cards.filter((p) => matchesPerson(p, state)).map((p) => p.number))
    const ordered = [...cards].sort((a, b) => comparePeople(a, b, state.sort))
    if (ordered.some((p, i) => list.children[i] !== p.el)) list.append(...ordered.map((p) => p.el))
    for (const p of cards) p.el.hidden = !numbers.has(p.number)
    list.hidden = table
    grid.hidden = !table || !numbers.size
    random.disabled = !numbers.size
    if (table)
      for (const a of tiles) {
        const dim = !numbers.has(Number(a.parentElement!.dataset.number))
        a.parentElement!.toggleAttribute('data-dim', dim)
        if (dim) a.setAttribute('aria-description', 'Outside the active filters')
        else a.removeAttribute('aria-description')
      }
    for (const [el, old] of before)
      if (!el.hidden) {
        const r = el.getBoundingClientRect(),
          dx = old.x - r.x,
          dy = old.y - r.y
        if (dx || dy)
          el.animate(
            [
              { transform: 'translate(' + dx + 'px,' + dy + 'px)', opacity: 0.78 },
              { transform: 'none', opacity: 1 },
            ],
            { duration: 170, easing: 'ease-out' },
          )
      }
    empty.hidden = !!numbers.size
    find('scientist-count').textContent = numbers.size + ' of ' + cards.length + ' scientists'
    const tokens: [string, string][] = []
    if (state.q) tokens.push(['q', state.q])
    for (const g of groups) for (const value of state[g]) tokens.push([g, value])
    chips.replaceChildren(
      ...tokens.map(([group, value]) => {
        const b = document.createElement('button')
        b.dataset.remove = group
        b.dataset.value = value
        const label =
          group === 'type'
            ? inputs.find((i) => i.value === value)?.labels?.[0]?.textContent?.trim()
            : value
        b.textContent = (label || value) + ' ×'
        b.setAttribute('aria-label', 'Remove ' + (label || value) + ' filter')
        return b
      }),
    )
    clear.hidden = !tokens.length
    clearSearch.hidden = !state.q
    syncControls()
  }
  function update() {
    const url = new URL(location.href)
    writeDirectory(state, url.searchParams)
    history.replaceState(history.state, '', url)
    render()
  }
  function clearAll() {
    const preserved = { view: state.view, sort: state.sort }
    state = { ...defaults(), ...preserved }
    update()
    search.focus()
  }
  function closeMenus() {
    for (const d of bar.querySelectorAll('details[open]')) d.removeAttribute('open')
  }
  function dismissOutside(ev: Event) {
    const target = ev.target as Element
    for (const d of bar.querySelectorAll('details[open]'))
      if (!d.contains(target)) d.removeAttribute('open')
  }
  document.addEventListener('click', dismissOutside)
  document.addEventListener('focusin', dismissOutside)
  empty.querySelector('button')!.onclick = clearAll
  bar.addEventListener('click', (ev) => {
    const b = (ev.target as Element).closest('button')
    if (!b) return
    if (b === random) {
      // The directory's delegated opener handles this same click and restores focus here.
      const results = cards.filter(({ el }) => !el.hidden)
      const pool =
        results.length > 1
          ? results.filter(
              ({ profile }) => profile.dataset.openScientist !== random.dataset.openScientist,
            )
          : results
      const chosen = pool[Math.floor(Math.random() * pool.length)]
      if (chosen) {
        random.dataset.openScientist = chosen.profile.dataset.openScientist!
        random.dataset.profileUrl = chosen.profile.href
      }
      return
    }
    if (b === toggle) {
      toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'))
      closeMenus()
      return
    }
    if (b === clear) {
      clearAll()
      return
    }
    if (b === clearSearch) {
      state.q = ''
      search.focus()
    } else if (b === all) state.field = []
    else if (b.dataset.field)
      state.field = choices.field.filter((v) =>
        v === b.dataset.field ? !state.field.includes(v) : state.field.includes(v),
      )
    else if (b.dataset.view) state.view = b.dataset.view
    else if (b.dataset.remove) {
      const key = b.dataset.remove
      if (key === 'q') state.q = ''
      else state[key as Group] = state[key as Group].filter((v) => v !== b.dataset.value)
      search.focus()
    } else return
    update()
  })
  bar.addEventListener('input', (ev) => {
    if (ev.target === search) state.q = search.value
    else if (ev.target === sort) state.sort = sort.value
    else if (ev.target instanceof HTMLInputElement) {
      const group = ev.target.name as Group
      state[group] = inputs.filter((i) => i.name === group && i.checked).map((i) => i.value)
    } else return
    update()
  })
  bar.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return
    const menu = (ev.target as HTMLElement).closest('details[open]')
    if (menu) {
      menu.removeAttribute('open')
      menu.querySelector('summary')?.focus()
    } else if (toggle.offsetWidth) {
      toggle.setAttribute('aria-expanded', 'false')
      toggle.focus()
    }
  })
  const compact = matchMedia('(max-width:560px)')
  function responsiveTable() {
    grid.setAttribute('role', compact.matches ? 'list' : 'grid')
    for (const row of grid.children)
      row.setAttribute('role', compact.matches ? 'presentation' : 'row')
    for (const tile of tiles)
      tile.parentElement!.setAttribute('role', compact.matches ? 'listitem' : 'gridcell')
  }
  responsiveTable()
  compact.addEventListener('change', responsiveTable)
  grid.addEventListener('pointerover', (ev) =>
    (ev.target as Element).closest('a')?.removeAttribute('data-dismissed'),
  )
  grid.addEventListener('focusin', (ev) => {
    const a = (ev.target as Element).closest('a')
    if (a) {
      a.removeAttribute('data-dismissed')
      grid.querySelector('[tabindex="0"]')?.setAttribute('tabindex', '-1')
      a.tabIndex = 0
    }
  })
  grid.addEventListener('keydown', (ev) => {
    const i = tiles.indexOf(ev.target as HTMLAnchorElement)
    if (i < 0) return
    if (ev.key === 'Escape') {
      tiles[i].setAttribute('data-dismissed', '')
      return
    }
    const cols = compact.matches ? 1 : 10
    const delta: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowDown: cols,
      ArrowUp: -cols,
      Home: -i,
      End: tiles.length - 1 - i,
    }
    if (Object.hasOwn(delta, ev.key)) {
      ev.preventDefault()
      tiles[Math.min(tiles.length - 1, Math.max(0, i + delta[ev.key]))].focus()
    }
  })
  window.addEventListener('popstate', () => {
    state = readDirectory(new URLSearchParams(location.search), choices)
    render(false)
  })
  // Keep native edits made during the lazy import unless the URL supplied a value.
  const params = new URLSearchParams(location.search)
  if (!params.has('q') && search.value) state.q = search.value
  if (!params.has('sort')) state.sort = sort.value
  for (const g of ['era', 'type'] as const)
    if (!params.has(g))
      state[g] = inputs.filter((i) => i.name === g && i.checked).map((i) => i.value)
  if (state.q || state.sort !== 'time' || state.era.length || state.type.length) {
    const url = new URL(location.href)
    writeDirectory(state, url.searchParams)
    history.replaceState(history.state, '', url)
  }
  render(false)
  bar.dataset.ready = 'true'
}
