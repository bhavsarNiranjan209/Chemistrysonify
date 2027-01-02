import * as engine from '../audio/engine'
import { noteName, type Note } from '../audio/score'
import { soundProblem } from '../ui/recovery'
import { candidates, defaults, elementInfo } from '../viz/reference-structures'
import type { referenceScene } from '../viz/reference-scene'

const host = document.querySelector<HTMLElement>('.lesson-model [data-stage]')!
const poster = host.querySelector('img')!
const model = candidates('H2O')[0]
const status = document.querySelector<HTMLElement>('#ex-status')!
const motion = matchMedia('(prefers-reduced-motion: reduce)')
let scene: ReturnType<typeof referenceScene>
let active: HTMLButtonElement | undefined
let generation = 0
let disposed = false

function stop() {
  generation++
  engine.stop()
  active?.removeAttribute('data-playing')
  active = undefined
  status.replaceChildren()
}

async function play(button: HTMLButtonElement, note: Note, site: number) {
  stop()
  const token = generation
  const retry = () => void play(button, note, site)
  const waiting = window.setTimeout(() => {
    if (token === generation) status.replaceChildren(soundProblem(null, retry))
  }, 1500)
  try {
    await engine.play(
      [{ ...note, start: 0, duration: 0.75, gain: 0.55 }],
      { instrument: 'bell', volume: 0.6 },
      () => {
        if (token === generation) button.removeAttribute('data-playing')
      },
    )
    if (token !== generation) return
    active = button
    button.setAttribute('data-playing', '')
    status.textContent =
      elementInfo.get(note.symbol)!.name + ' produces ' + noteName(note.midi) + '.'
    if (!motion.matches) scene?.pulse(site)
  } catch (error) {
    if (token !== generation) return
    stop()
    status.replaceChildren(soundProblem(error, retry))
  } finally {
    clearTimeout(waiting)
  }
}

const voices = Array.from(
  document.querySelectorAll<HTMLButtonElement>('#trace [data-note]'),
  (button) => {
    const note: Note = JSON.parse(button.dataset.note!)
    const site = model.atoms.findIndex((atom) => atom.el === note.symbol)
    button.onclick = () => void play(button, note, site)
    button.disabled = false
    return { button, note }
  },
)

function fallback() {
  scene?.dispose()
  scene = undefined
  host.removeAttribute('tabindex')
  host.removeAttribute('role')
  host.removeAttribute('aria-label')
  poster.hidden = false
}

async function mount() {
  try {
    const { referenceScene } = await import('../viz/reference-scene')
    if (disposed) return
    scene = referenceScene(
      host,
      (site) => {
        const voice = voices.find(({ note }) => note.symbol === model.atoms[site].el)
        if (voice) void play(voice.button, voice.note, site)
      },
      fallback,
      true,
    )
    if (!scene) return
    scene.model(model, { ...defaults })
    host.tabIndex = 0
    host.setAttribute('role', 'group')
    host.setAttribute('aria-label', 'Drag to rotate, or use the arrow keys.')
    poster.hidden = true
  } catch {
    fallback()
  }
}
void mount()
window.addEventListener('pagehide', (event) => {
  stop()
  if (!event.persisted) {
    disposed = true
    scene?.dispose()
  }
})
