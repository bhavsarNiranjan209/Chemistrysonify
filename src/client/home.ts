import '../ui/connection'
import { recovery } from '../ui/recovery'
import { formulaEntry } from '../ui/formula-entry'
import { catalog } from '../core/catalog.js'

import { mountHeroModel } from './hero-model'
const host = document.querySelector<HTMLElement>('#hero-model')!
mountHeroModel(host)

const dialog = document.querySelector<HTMLDialogElement>('.home-structure-dialog')!
let panel: ReturnType<typeof import('./structure-panel').mountStructurePanel> | undefined
async function explore(formula: string) {
  dialog.showModal()
  dialog.querySelector('.recovery')?.remove()
  try {
    const { mountStructurePanel } = await import('./structure-panel')
    if (!dialog.open) return
    panel ??= mountStructurePanel(dialog.querySelector('[data-reference-viewer]')!)
    panel.update({ formula })
  } catch {
    if (!dialog.open) return
    panel?.hide()
    const failure = recovery(
      'network',
      'The structure couldn’t load',
      'The illustration is still on the page. Check your connection before trying again.',
      'Back to illustration',
      () => dialog.close(),
    )
    failure.setAttribute('role', 'alert')
    dialog.append(failure)
  }
}
dialog.addEventListener('close', () => panel?.hide())
document
  .querySelector('[data-explore-exhibit]')!
  .addEventListener('click', () => void explore(host.dataset.formula!))
document.querySelector('.molecule-cards')!.addEventListener('click', (event) => {
  const button =
    event.target instanceof Element && event.target.closest<HTMLElement>('[data-structure]')
  if (button) void explore(button.dataset.structure!)
})

const player = document.querySelector<HTMLFormElement>('#formula-player')!
const input = player.querySelector('input')!
const label = player.querySelector('button span')!
const status = player.querySelector<HTMLElement>('[role=status]')!
const hint = 'Artistic sonification · 3-second preview'
let preview: AbortController | undefined

function resetPlayer() {
  preview?.abort()
  preview = undefined
  input.removeAttribute('aria-invalid')
  player.removeAttribute('data-active')
  label.textContent = 'Play'
  status.textContent = hint
}

async function playFormula(signal: AbortSignal) {
  player.setAttribute('data-active', '')
  label.textContent = 'Stop'
  status.textContent = 'Loading audio…'
  try {
    const [{ elements, compounds }, { parseFormula }, { makeScore }, engine] = await Promise.all([
      catalog(),
      import('../chem/formula-parser'),
      import('../audio/score'),
      import('../audio/engine'),
    ])
    if (signal.aborted) return
    let parsed
    try {
      parsed = parseFormula(input.value, elements, compounds)
    } catch (error) {
      resetPlayer()
      input.setAttribute('aria-invalid', 'true')
      status.textContent = error instanceof Error ? error.message : 'Check the formula.'
      input.focus()
      return
    }
    const score = makeScore(parsed.counts, { mode: 'chord', duration: 3 }, elements)
    signal.addEventListener('abort', engine.stop, { once: true })
    status.textContent = 'Playing ' + parsed.formula + ' · Artistic sonification'
    await engine.play(score, { instrument: 'bell', volume: 0.55 }, resetPlayer)
  } catch {
    if (signal.aborted) return
    resetPlayer()
    status.textContent = 'Audio unavailable. Check your connection and browser audio settings.'
  }
}

player.addEventListener('submit', (event) => {
  event.preventDefault()
  if (preview) return resetPlayer()
  preview = new AbortController()
  void playFormula(preview.signal)
})
input.addEventListener(
  'focus',
  () => {
    void catalog()
      .then(({ elements, compounds }) => formulaEntry(input, elements, compounds))
      .catch(() => {
        // Playback reports unavailable data and can still retry on submit.
      })
  },
  { once: true },
)
input.addEventListener('input', resetPlayer)
window.addEventListener('pagehide', resetPlayer)
