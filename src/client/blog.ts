export function formatDates() {
  const update = () => {
    const locale = document.documentElement.lang
    // Keep the editorial calendar date even for readers west of the publication timezone.
    const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' })
    const duration = new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: 'minute',
      unitDisplay: 'short',
    })
    document
      .querySelectorAll<HTMLTimeElement>('.story-meta time')
      .forEach((el) => (el.textContent = date.format(new Date(el.dateTime.slice(0, 10)))))
    document
      .querySelectorAll<HTMLElement>('[data-reading]')
      .forEach((el) => (el.textContent = duration.format(Number(el.dataset.reading))))
  }
  update()
  document.addEventListener('localechange', update)
}
export function filterBlog() {
  const form = document.querySelector<HTMLFormElement>('.story-filters')
  if (!form) return
  const cards = [...document.querySelectorAll<HTMLElement>('[data-story]')].map((el) => ({
    el,
    category: el.dataset.category!,
    tags: JSON.parse(el.dataset.tags!) as string[],
    text: el.innerText.toLowerCase(),
  }))
  const empty = document.querySelector<HTMLElement>('[data-no-stories]')!
  function filter() {
    const data = new FormData(form!)
    const query = String(data.get('query')).toLowerCase().trim()
    const category = data.get('category'),
      tag = String(data.get('tag'))
    for (const card of cards)
      card.el.hidden = Boolean(
        (category && card.category !== category) ||
        (tag && !card.tags.includes(tag)) ||
        !card.text.includes(query),
      )
    empty.hidden = cards.some((card) => !card.el.hidden)
  }
  form.hidden = false
  form.oninput = filter
  form.onreset = () => queueMicrotask(filter)
  form.onsubmit = (e) => {
    e.preventDefault()
    filter()
  }
  formatDates()
  filter()
}
