import * as engine from '../audio/engine'
import { makeScore, noteName, type Note } from '../audio/score'
import { haber, lessonBonds, readLesson, type Lesson } from '../chem/lesson'
import { English } from '../i18n/en.js'
import { href } from '../lib/paths'
import { formulaProblem, soundProblem } from '../ui/recovery'
import { elementFill, symbolInk } from '../viz/palette'
import { displayFormula, elementInfo } from '../viz/reference-structures'
import elements from '../data/elements.json'
import { mountStructurePanel } from './structure-panel'

const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const input = get<HTMLInputElement>('#ex-formula')
const speed = get<HTMLInputElement>('#speed')
const volume = get<HTMLInputElement>('#volume')
const instrument = get<HTMLSelectElement>('#instrument')
const studio = get<HTMLAnchorElement>('#studio-link')
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-play]')
const examples = document.querySelectorAll<HTMLButtonElement>('[data-example]')
const panel = get('[data-reference-viewer]')
const trace = get('#trace')
const template = get<HTMLTemplateElement>('#note-template')
const status = get('#ex-status')
const output = get('#score-status')
const demo = get('#demo-status')
const map = get('#score-map')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const radio = (name: string) => get<HTMLInputElement>('input[name="' + name + '"]:checked').value
const duration = 4
let lesson: Lesson | undefined
let score: Note[] = []
let playing = false
let generation = 0
let frame = 0
let cursor: HTMLElement | undefined
let inspector: { note: Note; value: HTMLElement } | undefined
const rows = new Map<string, HTMLElement>()
const key = (note: Note) => note.symbol + (note.phase ?? '')
const options = () => ({
  mode: lesson?.reaction ? 'reaction' : radio('mode'),
  instrument: instrument.value,
  range: radio('range'),
  speed: speed.valueAsNumber,
  volume: volume.valueAsNumber / 100,
  duration,
})

function pitch(note: Note) {
  return noteName(note.midi) + ' · ' + note.hz.toFixed(1) + ' Hz'
}

const viewer = mountStructurePanel(panel, new URLSearchParams(), panel, (atom, phase) => {
  const info = document.createElement('span')
  const value = document.createElement('b')
  const note = score.find((n) => n.symbol === atom.el && n.phase === phase)
  info.append('Score note ', value)
  if (note) {
    inspector = { note, value }
    value.textContent = pitch(note)
    void play(note)
  } else value.textContent = 'Not available'
  return info
})

function setPlaying(active: boolean) {
  playing = active
  for (const button of buttons) {
    button.toggleAttribute('data-stop', active)
    button.querySelector('span')!.textContent = active ? 'Stop' : 'Play'
  }
}
function stop() {
  generation++
  engine.stop()
  cancelAnimationFrame(frame)
  setPlaying(false)
  demo.replaceChildren()
  status.replaceChildren()
  output.replaceChildren()
  for (const row of rows.values()) row.removeAttribute('data-playing')
  panel.removeAttribute('data-phase')
  if (cursor) cursor.hidden = true
}

async function play(solo?: Note, feedback = demo) {
  if (!lesson || !score.length) return
  stop()
  const token = generation
  const selection = solo ? [{ ...solo, start: 0, duration: 0.75, gain: 0.55 }] : score
  const settings = options()
  const end = duration / settings.speed
  const previous = new Set<string>()
  const report = () => {
    const time = engine.position()
    const sounding = selection.filter((n) => n.start <= time && time < n.start + n.duration)
    const active = new Set(sounding.map(key))
    for (const id of previous)
      if (!active.has(id)) {
        rows.get(id)?.removeAttribute('data-playing')
        previous.delete(id)
      }
    for (const note of sounding) {
      const id = key(note)
      if (previous.has(id)) continue
      previous.add(id)
      rows.get(id)?.setAttribute('data-playing', '')
      if (note.phase !== undefined) panel.dataset.phase = String(note.phase)
      if (!motion.matches && (solo || settings.mode === 'walk')) {
        const site = viewer.symbol(note.symbol)
        if (site >= 0) viewer.pulse(site)
      }
    }
    if (cursor) {
      cursor.hidden = !!solo || motion.matches
      if (!cursor.hidden) cursor.style.transform = 'scaleX(' + Math.min(1, time / end) + ')'
    }
    frame = requestAnimationFrame(report)
  }
  const message = solo ? status : feedback
  const retry = () => void play(solo, feedback)
  const waiting = window.setTimeout(() => {
    if (generation === token) message.replaceChildren(soundProblem(null, retry))
  }, 1500)
  setPlaying(true)
  try {
    await engine.play(selection, settings, () => {
      if (generation !== token) return
      stop()
      if (solo)
        status.textContent =
          elementInfo.get(solo.symbol)!.name + ' produces ' + noteName(solo.midi) + '.'
      else feedback.textContent = English.messages.complete
    })
    if (generation !== token) return
    message.textContent = solo
      ? elementInfo.get(solo.symbol)!.name + ' produces ' + noteName(solo.midi) + '.'
      : 'Playing'
    report()
  } catch (error) {
    if (generation !== token) return
    stop()
    message.replaceChildren(soundProblem(error, retry))
  } finally {
    clearTimeout(waiting)
  }
}

function transport(feedback: HTMLElement) {
  if (playing) stop()
  else void play(undefined, feedback)
}

function linkStudio() {
  studio.hidden = !lesson
  if (!lesson) return
  const params = new URLSearchParams({ q: input.value.trim(), view: radio('view') })
  for (const [name, value] of Object.entries(options())) params.set(name, String(value))
  params.set('volume', volume.value)
  const choice = viewer.selectedChoice()
  const form = viewer.elementForm()
  if (choice) params.set('structure', choice)
  if (form) params.set('form', form)
  studio.href = href('create/?' + params)
}

function breakdown() {
  const list = get('#breakdown')
  list.replaceChildren()
  if (!lesson) return
  const add = (heading: string, value?: string) => {
    const group = document.createElement('div')
    const term = document.createElement('dt')
    const description = document.createElement('dd')
    term.textContent = heading
    if (value !== undefined) {
      description.dir = 'ltr'
      description.translate = false
    }
    description.textContent = value ?? 'Not available'
    group.append(term, description)
    list.append(group)
  }
  add(
    'Atoms',
    Object.entries(lesson.counts)
      .map(([el, n]) => el + ' × ' + n)
      .join('  +  '),
  )
  const [left, right] = lessonBonds(lesson, viewer.selectedModel())
  const arrow = lesson.formula.includes('⇌') ? ' ⇌ ' : ' → '
  add('Bonds', lesson.reaction ? (left && right ? left + arrow + right : undefined) : left)
}

function drawTrace() {
  trace.replaceChildren()
  rows.clear()
  if (!lesson) return
  let side: number | undefined
  for (const note of score) {
    const id = key(note)
    if (rows.has(id)) continue
    if (side !== note.phase) {
      side = note.phase
      const heading = document.createElement('h3')
      heading.textContent = side === 0 ? 'Reactants' : 'Products'
      trace.append(heading)
    }
    const el = elementInfo.get(note.symbol)!
    const count = note.phase === 1 ? lesson.reaction!.products[el.symbol] : lesson.counts[el.symbol]
    const row = template.content.querySelector('button')!.cloneNode(true) as HTMLButtonElement
    row.style.setProperty('--atom-fill', elementFill(el.symbol))
    row.style.setProperty('--atom-ink', symbolInk(el.symbol))
    row.querySelector('.symbol')!.textContent = el.symbol
    const name = row.querySelector<HTMLElement>('.note-name')!
    name.id = 'element-' + id
    name.textContent = el.name + ' × ' + count
    row.querySelector('.note-data')!.textContent =
      'Period ' + el.period + ' · ' + (el.group ? 'Group ' + el.group : 'f-block series')
    row.querySelector('.frequency strong')!.textContent = noteName(note.midi)
    row.querySelector('.frequency small')!.textContent = note.hz.toFixed(1) + ' Hz'
    row.setAttribute('aria-label', 'Play ' + noteName(note.midi))
    row.setAttribute('aria-describedby', name.id)
    row.onclick = () => void play(note)
    trace.append(row)
    rows.set(id, row)
  }
}

// Keep simultaneous elements on separate lanes even if they share a pitch.
function drawScore() {
  map.replaceChildren()
  cursor = undefined
  get('#score-name').textContent = displayFormula(lesson?.formula ?? '')
  const end = duration / speed.valueAsNumber
  get('#end-time').textContent = lesson
    ? new Intl.NumberFormat(document.documentElement.lang, {
        style: 'unit',
        unit: 'second',
        maximumFractionDigits: 2,
      }).format(end)
    : ''
  if (!lesson) return
  const lanes = new Map<string, HTMLElement>()
  for (const note of [...score].sort((a, b) => b.midi - a.midi)) {
    const id = note.symbol + note.midi
    let lane = lanes.get(id)
    if (!lane) {
      lane = document.createElement('div')
      const label = document.createElement('bdi')
      label.textContent = noteName(note.midi)
      lane.append(label)
      lanes.set(id, lane)
      map.append(lane)
    }
    const bar = document.createElement('span')
    bar.style.left = (100 * note.start) / end + '%'
    bar.style.width = (100 * note.duration) / end + '%'
    bar.style.backgroundColor = elementFill(note.symbol)
    bar.style.color = symbolInk(note.symbol)
    bar.textContent = note.symbol
    lane.append(bar)
  }
  cursor = document.createElement('i')
  cursor.hidden = true
  map.append(cursor)
}
function compose() {
  const settings = options()
  score = lesson ? makeScore(lesson.counts, settings, elements, lesson.reaction) : []
  for (const b of buttons) b.disabled = !score.length
  get('#rhythm').hidden = !!lesson?.reaction
  get('#mode-help').textContent = !lesson
    ? 'Check the formula.'
    : lesson.reaction
      ? 'Hear the reactants first, then the products.'
      : settings.mode === 'walk'
        ? 'Hear the atoms in sequence, one step at a time.'
        : 'Hear all the elements together, one note per element.'
  if (inspector?.value.isConnected) {
    const selected = inspector.note
    const note = score.find((n) => key(n) === key(selected))
    inspector.value.textContent = note ? pitch(note) : 'Not available'
  }
  drawTrace()
  drawScore()
  linkStudio()
}
function showModel() {
  if (!lesson) return
  const { formula, identity, reaction } = lesson
  viewer.update({
    formula,
    identity,
    reaction,
    preferAtom: true,
    view: radio('view'),
    ...(reaction?.equation === haber ? { title: 'Haber process', scientist: 'Fritz Haber' } : {}),
    soundtrack: () => ({ score, ...options() }),
    beforeExport: stop,
  })
  breakdown()
  linkStudio()
}
function update() {
  stop()
  inspector = undefined
  const error = get('#formula-error')
  error.replaceChildren()
  try {
    lesson = readLesson(input.value)
  } catch (e) {
    lesson = undefined
    const message = e instanceof Error ? e.message : 'Check the formula.'
    error.append(formulaProblem(input, message))
    viewer.update({ error: message })
    breakdown()
  }
  input.setAttribute('aria-invalid', String(!lesson))
  for (const button of examples)
    button.setAttribute('aria-pressed', String(lesson?.formula === button.dataset.example))
  compose()
  showModel()
}
get<HTMLFormElement>('#demo').onsubmit = (e) => {
  e.preventDefault()
  transport(demo)
}
get('.listen-actions [data-play]').onclick = () => transport(output)
for (const b of examples)
  b.onclick = () => {
    input.value = b.dataset.example!
    update()
  }
input.oninput = update
get('#visualizer').onchange = showModel
panel.addEventListener('change', (event) => {
  if ((event.target as HTMLElement).matches('[data-form], [data-choice]')) {
    breakdown()
    linkStudio()
  }
})
const tools = get('#model-tools')
tools.onclick = () => {
  const expanded = panel.toggleAttribute('data-expanded')
  tools.setAttribute('aria-expanded', String(expanded))
}
get('#sound-settings').oninput = (event) => {
  get('output[for="volume"]').textContent = volume.value + '%'
  get('output[for="speed"]').textContent = speed.value + '×'
  if (event.target === volume) {
    engine.setVolume(options().volume)
    linkStudio()
    return
  }
  const resume = playing
  stop()
  compose()
  if (resume) void play(undefined, output)
}
document.addEventListener('localechange', drawScore)
window.addEventListener('pagehide', stop)
update()
