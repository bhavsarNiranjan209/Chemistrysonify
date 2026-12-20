import { settings } from '../core/studio-state.js'

const controlIds = [
  ...settings,
  'trend',
  'property',
  'law',
  'model-temperature',
  'model-amount',
  'q',
]
type Control = HTMLInputElement | HTMLSelectElement
const byId = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
  document.getElementById(id) as T

export function studioActions<T>(actions: {
  snapshot: () => T
  restore: (extra: T) => void
  transport: () => void
  step: (direction: number) => void
  fullscreen: () => void
}) {
  const controls = controlIds.map((id) => byId<Control>(id))
  const undo = byId('undo'),
    redo = byId('redo'),
    help = byId<HTMLDialogElement>('shortcuts')
  const volume = byId<HTMLInputElement>('volume')
  let audible = volume.valueAsNumber || 60
  const read = () => ({
    values: controls.map((c) =>
      c instanceof HTMLInputElement && c.type === 'checkbox' ? c.checked : c.value,
    ),
    view: document.querySelector<HTMLInputElement>('#visualizer input:checked')!.value,
    extra: actions.snapshot(),
  })
  const states = [read()]
  let position = 0,
    restoring = false,
    field = '',
    edit = '',
    previous = 0
  const sync = () => {
    undo.disabled = position === 0
    redo.disabled = position === states.length - 1
    byId('mute').setAttribute('aria-pressed', String(!volume.valueAsNumber))
  }
  // Consecutive keystrokes and slider samples form a single user edit.
  document.addEventListener(
    'input',
    (e) => {
      const input = e.target
      if (input instanceof HTMLInputElement && (input.id === 'q' || input.type === 'range')) {
        field = input.id
        queueMicrotask(() => {
          field = ''
        })
      }
    },
    true,
  )
  document.addEventListener('change', () => {
    edit = ''
  })
  function record() {
    if (restoring) return
    const state = read()
    if (JSON.stringify(states[position]) === JSON.stringify(state)) return
    const now = performance.now()
    states.length = position + 1
    if (field && field === edit && now - previous < 650) states[position] = state
    else {
      states.push(state)
      if (states.length > 100) states.shift()
      position = states.length - 1
    }
    previous = now
    edit = field
    sync()
  }
  function move(offset: number) {
    const state = states[position + offset]
    if (!state) return
    restoring = true
    edit = ''
    try {
      controls.forEach((control, i) => {
        const value = state.values[i]
        if (typeof value === 'boolean' && control instanceof HTMLInputElement)
          control.checked = value
        else control.value = String(value)
      })
      document.querySelector<HTMLInputElement>(
        '#visualizer input[value="' + state.view + '"]',
      )!.checked = true
      actions.restore(state.extra)
      position += offset
    } finally {
      restoring = false
      sync()
    }
  }
  undo.onclick = () => move(-1)
  redo.onclick = () => move(1)
  byId('previous-step').onclick = () => actions.step(-1)
  byId('next-step').onclick = () => actions.step(1)
  byId('mute').onclick = () => {
    if (volume.valueAsNumber) {
      audible = volume.valueAsNumber
      volume.value = '0'
    } else volume.value = String(audible)
    volume.dispatchEvent(new Event('input', { bubbles: true }))
    edit = ''
  }
  byId('shortcut-help').onclick = () => help.showModal()
  help.querySelector('button')!.onclick = () => help.close()
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.isComposing || e.altKey || document.querySelector('dialog[open]'))
      return
    const target = e.target
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || target.closest('input,textarea,select,[role=textbox]'))
    )
      return
    const key = e.key.toLowerCase()
    let action: (() => void) | undefined
    if (e.ctrlKey || e.metaKey) {
      if (key === 'z') action = () => move(e.shiftKey ? 1 : -1)
      if (key === 'y') action = () => move(1)
    } else if (key === '?') action = () => help.showModal()
    else if (!e.shiftKey) {
      if (key === ' ') action = actions.transport
      if (key === 'm') action = () => byId('mute').click()
      if (key === 'f') action = actions.fullscreen
      if (key === 'arrowleft' || key === 'arrowright')
        action = () => actions.step(key === 'arrowleft' ? -1 : 1)
    }
    if (!action) return
    e.preventDefault()
    if (!e.repeat || key.startsWith('arrow')) action()
  })
  sync()
  return { record }
}
