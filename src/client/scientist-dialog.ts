import './scientist-view'
const dialog = document.querySelector<HTMLDialogElement>('#scientist-dialog')!
const content = dialog.querySelector<HTMLElement>('[data-scientist-dialog-content]')!
const close = dialog.querySelector<HTMLButtonElement>('[data-close-scientist]')!
const cache = new Map<string, HTMLElement>()
let opener: HTMLElement | undefined
let revision = 0
let ownsHistory = false
let previousOverflow = ''

function selectedSlug() {
  try {
    return decodeURIComponent(location.hash.slice(1))
  } catch {
    return ''
  }
}
function sourceLink(slug: string) {
  return Array.from(document.querySelectorAll<HTMLAnchorElement>('a[data-open-scientist]')).find(
    (a) => a.dataset.openScientist === slug,
  )
}
async function openScientist(slug: string, trigger?: HTMLElement, updateURL = false) {
  const link = sourceLink(slug)
  if (!link) return
  dialog.querySelector<HTMLAnchorElement>('[data-profile-link]')!.href = link.href
  const token = ++revision
  opener = trigger?.matches('article')
    ? (trigger.querySelector<HTMLAnchorElement>('a') ?? link)
    : (trigger ?? link)
  if (!dialog.open) {
    previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    dialog.showModal()
  }
  close.focus({ preventScroll: true })
  dialog.scrollTop = 0
  const status = document.createElement('p')
  status.id = 'scientist-dialog-title'
  status.setAttribute('role', 'status')
  status.textContent = 'Loading scientist…'
  content.replaceChildren(status)
  if (updateURL && selectedSlug() !== slug) {
    const url = new URL(location.href)
    url.hash = slug
    history.pushState(history.state, '', url)
    ownsHistory = true
  }
  try {
    let profile = cache.get(slug)
    if (!profile) {
      const response = await fetch(link.href)
      if (!response.ok) throw Error('The scientist could not load.')
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html')
      const element = doc.querySelector<HTMLElement>('[data-scientist-profile]')
      if (!element) throw Error('The scientist profile is unavailable.')
      profile = element
      cache.set(slug, profile)
    }
    if (token !== revision || !dialog.open) return
    const copy = document.importNode(profile, true)
    // The surrounding directory owns the document heading. Preserve the profile hierarchy.
    for (const heading of Array.from(copy.querySelectorAll('h1,h2,h3')).reverse()) {
      const replacement = document.createElement('h' + (Number(heading.tagName.slice(1)) + 1))
      for (const attribute of heading.attributes)
        replacement.setAttribute(attribute.name, attribute.value)
      replacement.replaceChildren(...heading.childNodes)
      heading.replaceWith(replacement)
    }
    copy.querySelector('#scientist-profile-title')!.id = 'scientist-dialog-title'
    for (const disclosure of copy.querySelectorAll<HTMLElement>('[data-structure-disclosure]'))
      disclosure.hidden = false
    content.replaceChildren(copy)
    document.dispatchEvent(new Event('structure-disclosures-added'))
    if (trigger?.classList.contains('scientist-hear'))
      copy.querySelector('#scientist-work-title')?.scrollIntoView({ block: 'start' })
  } catch {
    if (token !== revision || !dialog.open) return
    status.textContent = 'The scientist could not load. '
    const retry = document.createElement('button')
    retry.type = 'button'
    retry.textContent = 'Try again'
    retry.onclick = () => void openScientist(slug, opener)
    const fallback = link.cloneNode(true) as HTMLAnchorElement
    fallback.removeAttribute('data-open-scientist')
    fallback.textContent = 'Open profile page'
    content.append(retry, fallback)
  }
}
function restoreScientist() {
  const slug = selectedSlug()
  if (sourceLink(slug)) void openScientist(slug)
  else {
    ownsHistory = false
    if (dialog.open) dialog.close()
  }
}
function dismiss() {
  dialog.close()
  if (ownsHistory) {
    ownsHistory = false
    history.back()
  } else if (sourceLink(selectedSlug())) {
    const url = new URL(location.href)
    url.hash = ''
    history.replaceState(history.state, '', url)
  }
}
close.onclick = dismiss
dialog.addEventListener('cancel', (event) => {
  event.preventDefault()
  dismiss()
})
let outside = false
dialog.addEventListener('pointerdown', (event) => {
  const bounds = dialog.getBoundingClientRect()
  outside =
    event.clientX < bounds.left ||
    event.clientX > bounds.right ||
    event.clientY < bounds.top ||
    event.clientY > bounds.bottom
})
dialog.addEventListener('click', (event) => {
  if (event.target === dialog && outside) dismiss()
  const link = (event.target as Element).closest<HTMLAnchorElement>('[data-scientist-play]')
  if (
    link &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey &&
    !event.altKey &&
    !event.button
  ) {
    try {
      sessionStorage.setItem('scientist-play', link.href)
    } catch {
      /* The Studio controls remain available. */
    }
  }
})
dialog.addEventListener('close', () => {
  revision++
  document.documentElement.style.overflow = previousOverflow
  for (const disclosure of content.querySelectorAll<HTMLDetailsElement>('details[open]'))
    disclosure.open = false
  opener?.focus({ preventScroll: true })
})
document.addEventListener('scientist-open', (event) => {
  const trigger = (event as CustomEvent<HTMLElement>).detail
  void openScientist(trigger.dataset.openScientist!, trigger, true)
})
window.addEventListener('popstate', restoreScientist)
window.addEventListener('hashchange', restoreScientist)
restoreScientist()
