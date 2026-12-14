// Paired line drawings. Only the accent moves, once, when motion is enabled.
const marks = {
  search: [
    'M6 9h13v13H6z M26 9h13v13H26z M6 29h13v13H6z M26 29h13v13H26z',
    'M43 30a11 11 0 1 1-22 0 11 11 0 1 1 22 0m-3 8 10 10',
  ],
  basket: ['M4 27h48M8 27l5 19h30l5-19M19 34v5m9-5v5m9-5v5', 'M20 5h16v16H20z M24 13h8m-4-4v8'],
  favourites: ['M8 8h40v40H8z M13 14h5M38 42h5', 'M28 14l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z'],
  formula: ['M6 13v30h7M50 13v30h-7M15 37h25', 'M20 19v13m11-13v13m-11-7h11m4 4q4-4 5 0l-5 5h5'],
  model: ['M12 20l16-10 16 10v17L28 47 12 37z M12 20l16 10 16-10M28 30v17', 'M5 48L50 6'],
  sound: ['M7 22h8l12-10v32l-12-10H7z', 'M36 22l12 12m0-12L36 34'],
  network: [
    'M4 10h15v23H4zM37 10h15v23H37zM9 16h5m28 0h5M11 34v8h10m14 0h10v-8',
    'M30 31l-5 9h6l-5 10',
  ],
  online: ['M6 28a22 22 0 1 0 44 0 22 22 0 1 0-44 0', 'M17 28l8 8 15-16'],
}

type Kind = keyof typeof marks

export function recovery(
  kind: Kind,
  heading: string,
  detail: string,
  label: string,
  run: () => void,
) {
  const box = document.createElement('span')
  box.className = 'recovery'
  box.dataset.state = kind
  const ns = 'http://www.w3.org/2000/svg'
  const icon = document.createElementNS(ns, 'svg')
  icon.setAttribute('viewBox', '0 0 56 56')
  icon.setAttribute('aria-hidden', 'true')
  for (const d of marks[kind]) {
    const path = document.createElementNS(ns, 'path')
    path.setAttribute('d', d)
    icon.append(path)
  }
  const copy = document.createElement('span')
  const title = document.createElement('strong')
  title.textContent = heading
  copy.append(title, detail)
  const action = document.createElement('button')
  action.type = 'button'
  action.textContent = label
  action.onclick = run
  box.append(icon, copy, action)
  return box
}

export function formulaProblem(field: HTMLInputElement, message: string) {
  const water =
    /^h2o$/i.test(field.value.trim().replace('₂', '2')) && !/^H2O$/.test(field.value.trim())
  return recovery(
    'formula',
    'Check the formula',
    water ? 'Water uses uppercase H and O. The 2 goes after H.' : message,
    water ? 'Use H₂O' : 'Edit formula',
    () => {
      if (water) {
        field.value = 'H2O'
        field.dispatchEvent(new Event('input', { bubbles: true }))
      }
      field.focus()
      if (!water) field.select()
    },
  )
}

export function soundProblem(error: unknown, retry: () => void) {
  if (error === null)
    return recovery(
      'sound',
      'Waiting for sound',
      'Your browser may need another tap before it can play.',
      'Try sound again',
      retry,
    )
  const blocked = error instanceof DOMException && error.name === 'NotAllowedError'
  return recovery(
    'sound',
    blocked ? 'Sound is blocked' : 'Sound couldn’t start',
    blocked
      ? 'Allow sound for this site in your browser, then try again.'
      : 'Check that your browser supports audio and allows sound on this site.',
    'Try sound again',
    retry,
  )
}
