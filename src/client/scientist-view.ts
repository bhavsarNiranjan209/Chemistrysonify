// Only scientist item cards offer a direct 3D launch, including cards in the lazy profile dialog.
document.addEventListener('click', (event) => {
  const disclosure = (event.target as Element)
    .closest('[data-view-3d]')
    ?.closest('[data-status]')
    ?.querySelector<HTMLDetailsElement>('[data-structure-disclosure]')
  if (!disclosure) return
  const dimension = disclosure.querySelector<HTMLSelectElement>('[data-dimension]')!
  dimension.value = '3d'
  disclosure.open = true
  dimension.dispatchEvent(new Event('change'))
  disclosure.scrollIntoView({ block: 'nearest', behavior: 'instant' })
})
