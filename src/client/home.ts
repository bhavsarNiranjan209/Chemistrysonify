import '../ui/connection'
import { recovery } from '../ui/recovery'
import { catalog } from '../core/catalog.js'

const host = document.querySelector<HTMLElement>('#hero-model')!
const note = host.querySelector<HTMLElement>('[role=status]')!
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let reference: ReturnType<typeof import('../viz/reference-scene').referenceScene>
let prepared = false
let inView = false
let interacted = false
let started = false
let disposed = false

function updateMotion() {
  reference?.rotate(!interacted && !motion.matches)
}
function interact() {
  if (!interacted) {
    interacted = true
    if (host.hasAttribute('data-live')) note.textContent = ''
    updateMotion()
  }
}
function poster(message: string) {
  host.removeAttribute('data-live')
  host.removeAttribute('tabindex')
  host.removeAttribute('role')
  host.removeAttribute('aria-label')
  note.textContent = message
}
function reveal() {
  host.setAttribute('data-live', '')
  host.tabIndex = 0
  host.setAttribute('role', 'group')
  host.setAttribute(
    'aria-label',
    host.dataset.name + ', 3D model. Drag to rotate, or use the arrow keys.',
  )
  note.textContent = interacted ? '' : 'Drag to rotate'
}
async function mount() {
  started = true
  try {
    // Give the poster its first paint before compiling the optional 3D renderer.
    await host
      .querySelector('img')!
      .decode()
      .catch(() => {})
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )
    if ('requestIdleCallback' in window)
      await new Promise<void>((resolve) =>
        window.requestIdleCallback(() => resolve(), { timeout: 800 }),
      )
    if (disposed) return
    if (!inView || document.hidden) {
      started = false
      return
    }
    const [{ referenceScene }, { candidates, defaults }] = await Promise.all([
      import('../viz/reference-scene'),
      import('../viz/reference-structures'),
    ])
    if (disposed) return
    reference = referenceScene(
      host,
      () => {},
      () => poster('3D view interrupted. Showing the molecular illustration.'),
      true,
    )
    if (!reference) {
      poster('WebGL unavailable. Showing the molecular illustration.')
      return
    }
    reference.model(candidates(host.dataset.formula!)[0], {
      ...defaults,
      style: 'ballstick',
      angle: false,
    })
    prepared = true
    reveal()
    updateMotion()
    visibility()
  } catch {
    poster('3D view unavailable. Showing the molecular illustration.')
  }
}
function visibility() {
  const visible = inView && !document.hidden
  if (visible && !started) void mount()
  if (prepared) reference?.visible(visible)
}
const viewport = new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting
  visibility()
})
viewport.observe(host)
host.addEventListener('pointerdown', interact, { passive: true })
host.addEventListener('keydown', (event) => {
  if (event.key.startsWith('Arrow') || event.key === '0') interact()
})
motion.addEventListener('change', updateMotion)
document.addEventListener('visibilitychange', visibility)
window.addEventListener('pagehide', (event) => {
  if (event.persisted) return
  disposed = true
  viewport.disconnect()
  motion.removeEventListener('change', updateMotion)
  document.removeEventListener('visibilitychange', visibility)
  reference?.dispose()
})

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
input.addEventListener('input', resetPlayer)
window.addEventListener('pagehide', resetPlayer)
