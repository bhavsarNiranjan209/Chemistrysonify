import { atomPreview } from './atom-preview.ts'
import { studioActions } from './studio-actions.ts'
import { orbitalData } from '../chem/orbitals.ts'
import { formulaEntry } from '../ui/formula-entry.ts'
import { plainDigits } from '../chem/formula-case.ts'
import { studioInput } from '../ui/studio-input.ts'
import { formulaProblem, soundProblem } from '../ui/recovery.ts'
import { elementFill, symbolInk } from '../viz/palette.ts'
import { mountMobileTransport } from './mobile-transport.ts'
import { readContext, showContext } from './scientist-context.ts'
import { mountLawControls } from './law-controls.ts'
import { English } from '../i18n/en.js'
import { shareScore } from './share.ts'
import { $, node, button } from '../core/dom.js'
import { catalog } from '../core/catalog.js'
import { settings, restoreControl } from '../core/studio-state.js'
import { parseFormula } from '../chem/formula-parser.ts'
import { balanceReaction, hasArrow } from '../chem/reaction-balancer.ts'
import { makeScore, noteName } from '../audio/score.ts'
import { populateTrends, position, closeDialog } from '../ui/elements.js'
const [{ elements, compounds }, engine, { mountStudioVisuals }] = await Promise.all([
  catalog(),
  import('../audio/engine.ts'),
  import('../viz/studio-viz.js'),
])
const bySymbol = new Map(elements.map((e) => [e.symbol, e])),
  q = $('#q'),
  mode = $('#mode'),
  params = new URLSearchParams(location.search)
let scientist,
  contextError = ''
try {
  scientist = await readContext(params)
  if (scientist) showContext(scientist)
} catch (error) {
  contextError = error.message
}
const linked = scientist?.item.playable
populateTrends($('#trend'))
restoreControl($('#trend'), params.get('trend'))
restoreControl($('#property'), params.get('property'))
let picks =
  params.has('els') || params.has('el')
    ? [...new Set((params.get('els') ?? params.get('el') ?? '').split(',').filter(Boolean))]
    : null
q.value = picks ? picks.join('') : (params.get('q') ?? 'H2O')
mode.value = params.has('trend')
  ? 'trend'
  : params.has('el')
    ? 'element'
    : hasArrow(q.value)
      ? 'reaction'
      : 'chord'
for (const key of settings) restoreControl($('#' + key), params.get(key))
if (linked) {
  picks = null
  q.value = linked.formula ?? ''
  mode.value = linked.mode
  if (linked.series) $('#trend').value = linked.series
  if (linked.property) $('#property').value = linked.property
}
const lawControls = mountLawControls(params, linked?.curve)
const lawMode = () => mode.value === 'curve'
function leaveContext() {
  scientist = undefined
  contextError = ''
  $('#scientist-context').hidden = true
}
const formatOptions = () =>
  Object.fromEntries(
    [...settings, 'trend', 'property'].map((k) => {
      const c = $('#' + k)
      return [
        k,
        c.type === 'checkbox'
          ? c.checked
          : k === 'volume'
            ? Number(c.value) / 100
            : ['duration', 'speed', 'root'].includes(k)
              ? Number(c.value)
              : c.value,
      ]
    }),
  )
let score = [],
  counts = {},
  reaction = null,
  visual = null,
  frameId = 0,
  state = 'stopped',
  generation = 0,
  structureError = '',
  normalizedFormula = ''
const view = $('#visualizer')
const viewValue = () => view.querySelector(':checked').value
if (params.get('view') === '3d') view.querySelector('[value="3d"]').checked = true
const grid = $('.studio-grid')
const describeInput = studioInput(q, compounds)
const refHost = document.querySelector('[data-reference-viewer]')
const preview = atomPreview(() => ({
  score,
  instrument: $('#instrument').value,
  volume: Number($('#volume').value) / 100,
}))
const refPanel = (await import('./structure-panel.ts')).mountStructurePanel(
  refHost,
  params,
  grid,
  preview.select,
)
const structureId = params.get('structure')
const legacyReaction =
  !params.has('structure') &&
  !params.has('mode') &&
  hasArrow(q.value) &&
  params.get('subject')?.startsWith(q.value + ' · ')
const library =
  !scientist && !picks && (structureId?.startsWith('special-') || legacyReaction)
    ? await import('../viz/special-structures.ts')
    : undefined
const libraryModel = structureId ? library?.sharedCompound(structureId, q.value) : undefined
const libraryReaction = hasArrow(q.value)
  ? library?.sharedReaction(structureId, q.value)
  : undefined
let librarySelected = Boolean(libraryModel || libraryReaction)
const selectedCompound = () =>
  librarySelected && normalizedFormula === libraryModel?.formula ? libraryModel : undefined
const formatEntry = formulaEntry(q, elements, compounds)
let presetName = ''
let edits
refHost.addEventListener('modelchange', syncLocation)
grid.addEventListener('change', (event) => {
  if (event.target.matches('[data-choice]')) syncLocation()
})
window.ChemVisuals = { pulseAtom: (i) => refPanel.pulse(i) }
function updateView() {
  view.disabled = lawMode()
  $('#studio-options').hidden = view.disabled
  $('#studio-visuals').hidden = view.disabled
  if (view.disabled) {
    refPanel.hide()
    return
  }
  const raw = q.value.trim().toLowerCase()
  refPanel.update({
    title: scientist?.item.title ?? reaction?.title,
    beforeExport: stop,
    scientist: scientist?.person.name,
    soundtrack: () => {
      const { instrument, volume } = formatOptions()
      return { score, instrument, volume }
    },
    view: viewValue(),
    formula: normalizedFormula,
    rawFormula: plainDigits(q.value),
    records: selectedCompound() ? [libraryModel] : undefined,
    choices: mode.value === 'trend' ? Object.keys(counts) : picks,
    reaction,
    identity:
      (scientist?.item.type === 'T7' ? scientist.item.title : '') ||
      presetName ||
      (Object.hasOwn(compounds, raw) ? raw : ''),
    error: structureError,
  })
}
view.onchange = () => {
  updateView()
  syncLocation()
}
function query() {
  const out = new URLSearchParams()
  if (picks) out.set(picks.length === 1 ? 'el' : 'els', picks.join(','))
  else out.set('q', plainDigits(q.value))
  for (const key of settings) {
    const c = $('#' + key)
    out.set(key, c.type === 'checkbox' ? Number(c.checked) : c.value)
  }
  if (mode.value === 'trend') {
    out.set('trend', $('#trend').value)
    out.set('property', $('#property').value)
  }
  if (viewValue() === '3d' && !lawMode()) {
    out.set('view', '3d')
  }
  if (refPanel?.isOrbital()) out.set('model', 'orbital')
  const choice = selectedCompound()?.id ?? refPanel?.selectedChoice()
  if (choice) out.set('structure', choice)
  if (reaction) refPanel.saveReaction(out)
  if (scientist) {
    out.set('sci', scientist.person.slug)
    out.set('item', scientist.item.id)
  }
  if (lawMode()) lawControls.save(out)
  return out
}
function syncLocation() {
  history.replaceState(null, '', location.pathname + '?' + query())
  edits?.record()
}
function transportTitle() {
  if (lawMode()) return lawControls.title()
  if (mode.value === 'trend') return $('#trend').selectedOptions[0].textContent
  return normalizedFormula || q.value
}
const mobile = mountMobileTransport(() => transport(state))
function transport(next) {
  preview.stop()
  if (next !== 'playing') refPanel.audio?.(0, [], null)
  state = next
  $('#pause').disabled = next !== 'playing'
  $('#stop').disabled = next === 'stopped'
  $('#play').textContent = next === 'paused' ? English.actions.resume : English.actions.play
  const keepPlayFocus = mobile.narrow.matches && next === 'playing'
  $('#play').disabled = !score.length || (next === 'playing' && !keepPlayFocus)
  if (keepPlayFocus) $('#play').setAttribute('aria-disabled', 'true')
  else $('#play').removeAttribute('aria-disabled')
  $('#status').setAttribute('aria-live', keepPlayFocus ? 'off' : 'polite')
  mobile.sync(next, Boolean(score.length), transportTitle())
}
function stop() {
  soundNotice.replaceChildren()
  generation++
  engine.stop()
  cancelAnimationFrame(frameId)
  transport('stopped')
  visual?.frame(0, null, false)
  $('#status').textContent = score.length ? English.messages.ready : ''
}
function mount() {
  visual?.destroy()
  visual = mountStudioVisuals($('#roll'), score)
}
function showPicks() {
  const host = $('#picks')
  host.replaceChildren()
  for (const sym of picks ?? []) {
    const b = button(sym + ' ×', () => {
      picks = picks.filter((s) => s !== sym)
      q.value = picks.join('')
      refresh()
    })
    b.setAttribute('aria-label', 'Remove ' + sym)
    host.append(b)
  }
  document
    .querySelectorAll('#pick-grid button')
    .forEach((b) =>
      b.setAttribute(
        'aria-pressed',
        String((picks ?? Object.keys(counts)).includes(b.textContent)),
      ),
    )
}
function refresh(write = true) {
  formatEntry()
  stop()
  score = []
  counts = {}
  reaction = null
  normalizedFormula = ''
  $('#balance').hidden = true
  $('#chem-error').textContent = ''
  $('#input-tip').textContent = ''
  $('#trend-controls').hidden = mode.value !== 'trend'
  $('#volume-value').textContent = $('#volume').value + '%'
  $('#duration-value').textContent = $('#duration').value + ' s'
  $('#speed-value').textContent = $('#speed').value + '×'
  const opt = formatOptions()
  let error = ''
  let validStructureInput = false
  $('#law-controls').hidden = !lawMode()
  q.disabled = lawMode()
  for (const id of ['scale', 'root', 'range']) $('#' + id).disabled = lawMode()
  try {
    if (contextError) throw Error(contextError + ' Choose a formula or mode to start a new score.')
    if (lawMode()) {
      score = lawControls.score(mode.value, opt.duration / opt.speed, elements)
    } else if (mode.value === 'trend') {
      score = makeScore({}, opt, elements)
      counts = Object.fromEntries(score.map((e) => [e.symbol, 1]))
      if (opt.trend === 'all') {
        const absent = elements.filter((el) => el[opt.property] === null)
        if (absent.length)
          $('#input-tip').textContent = 'Not available: ' + absent.map((el) => el.symbol).join(', ')
      }
    } else if (hasArrow(q.value)) {
      reaction =
        librarySelected && libraryReaction?.equation === plainDigits(q.value)
          ? libraryReaction
          : balanceReaction(q.value, elements, compounds)
      counts = reaction.reactants
      $('#balance').hidden = reaction.isBalanced
      $('#input-tip').textContent = reaction.isBalanced
        ? 'Balanced equation: ' + reaction.equation
        : 'Suggested balance: ' + reaction.equation + '. Playback uses these coefficients.'
    } else if (picks) {
      if (!picks.length || picks.some((s) => !bySymbol.has(s)))
        throw Error(English.messages.chooseElement)
      counts = Object.fromEntries(picks.map((s) => [s, 1]))
    } else {
      const parsed = parseFormula(q.value, elements, compounds)
      counts = parsed.counts
      normalizedFormula = parsed.formula
      $('#input-tip').textContent = parsed.charge
        ? 'Net charge ' + (parsed.charge > 0 ? '+' : '') + parsed.charge
        : normalizedFormula === 'CO'
          ? 'CO is carbon monoxide. Use Co for cobalt.'
          : normalizedFormula === 'Co'
            ? 'Co is cobalt. Use CO for carbon monoxide.'
            : ''
    }
    if (mode.value === 'reaction' && !reaction) throw Error(English.messages.enterReaction)
    if (!lawMode() && mode.value !== 'trend') {
      validStructureInput = true
      const catalogue =
        opt.mode === 'shells'
          ? elements.map((el) => (el.shells ? el : orbitalData(el.symbol).element))
          : elements
      score = makeScore(counts, opt, catalogue, reaction)
    }
    if (!score.length)
      throw Error(
        opt.mode === 'shells' ? English.messages.missingShells : English.messages.missingTrend,
      )
    if (opt.mode === 'shells') {
      for (const symbol of Object.keys(counts).filter((s) => !bySymbol.get(s)?.shells))
        $('#input-tip').append(' ', symbol, ' · ', orbitalData(symbol).qualification)
    }
  } catch (e) {
    error = e.message
    score = []
  }
  structureError = validStructureInput ? '' : error
  describeInput(mode.value, error)
  if (
    error &&
    !validStructureInput &&
    !contextError &&
    !picks &&
    !lawMode() &&
    mode.value !== 'trend'
  ) {
    $('#chem-error').append(formulaProblem(q, error))
  } else $('#chem-error').textContent = error
  showPicks()
  updateView()
  if (write) syncLocation()
  mount()
  transport('stopped')
  $('#restart').disabled = !score.length
  for (const b of document.querySelectorAll('#exports button')) b.disabled = !score.length
  $('#status').textContent = error
    ? English.messages.invalidSelection
    : score.length + ' notes ready.'
}
function drawFrame() {
  const p = engine.position(),
    active = score.filter((e) => p >= e.start && p < e.start + e.duration)
  const analyser = engine.getAnalyser()
  refPanel.audio?.(p, active, analyser, score)
  visual.frame(p, analyser, true)
  const label = active.map((e) => e.symbol + ' ' + noteName(e.midi)).join(' · ')
  if (label && $('#status').textContent !== label) $('#status').textContent = label
  if (state === 'playing') frameId = requestAnimationFrame(drawFrame)
}
const soundNotice = node('div')
soundNotice.setAttribute('role', 'alert')
soundNotice.className = 'sound-notice'
$('#transport-controls').before(soundNotice)
function showSoundIssue(error) {
  const problem = soundProblem(error, () => {
    $('#play').focus({ preventScroll: true })
    $('#play').click()
  })
  soundNotice.replaceChildren(problem)
  problem.scrollIntoView({ block: 'nearest' })
}
async function start(restart = false, playButton) {
  if (!score.length || (playButton && state === 'playing')) return
  const freshPlay = playButton && state === 'stopped'
  const gen = ++generation
  soundNotice.replaceChildren()
  // A browser may leave resume() pending until another user gesture.
  const waiting = setTimeout(() => {
    if (gen === generation) showSoundIssue(null)
  }, 1500)
  try {
    if (state === 'paused' && !restart) await engine.resume()
    else {
      const playback = engine.play(score, formatOptions(), () => {
        cancelAnimationFrame(frameId)
        transport('stopped')
        visual.frame(0, null, false)
        $('#status').textContent = English.messages.complete
      })
      // play() creates/resumes the audio context synchronously inside the click.
      if (playButton && mobile.narrow.matches) playButton.focus({ preventScroll: true })
      await playback
    }
    if (gen !== generation) return
    soundNotice.replaceChildren()
    transport('playing')
    if (freshPlay) mobile.onPlay(transportTitle(), !lawMode() && mode.value !== 'trend')
    cancelAnimationFrame(frameId)
    drawFrame()
  } catch (e) {
    if (gen !== generation) return
    stop()
    showSoundIssue(e)
  } finally {
    clearTimeout(waiting)
  }
}
function changeFormula(name = '') {
  librarySelected = false
  presetName = name
  leaveContext()
  picks = null
  if (lawMode()) mode.value = 'chord'
  if (hasArrow(q.value)) mode.value = 'reaction'
  else if (['reaction', 'trend'].includes(mode.value)) mode.value = 'chord'
  refresh()
}
lawControls.listen(
  () => {
    leaveContext()
    refresh()
  },
  () => refresh(),
)
q.oninput = (event) => {
  if (!event.isComposing) changeFormula()
}
q.addEventListener('compositionend', () => changeFormula())
q.onkeydown = (e) => {
  if (e.key === 'Enter') start()
}
$('#presets').onclick = (event) => {
  const preset = event.target.closest('button[data-formula]')
  if (preset) {
    q.value = preset.dataset.formula
    changeFormula(preset.title)
  }
}
for (const key of [...settings, 'trend', 'property']) {
  const c = $('#' + key)
  c.oninput =
    key === 'volume'
      ? () => {
          engine.setVolume(Number(c.value) / 100)
          refPanel.setVolume(Number(c.value) / 100)
          preview.setVolume(Number(c.value) / 100)
          $('#volume-value').textContent = c.value + '%'
          syncLocation()
        }
      : () => {
          if (['mode', 'trend', 'property'].includes(key)) leaveContext()
          refresh()
        }
}
$('#play').onclick = (e) => start(false, e.currentTarget)
$('#mobile-play').onclick = (e) =>
  state === 'playing' ? $('#pause').click() : start(false, e.currentTarget)
$('#mobile-stop').onclick = stop
$('#restart').onclick = () => start(true)
$('#stop').onclick = stop
$('#pause').onclick = async () => {
  const gen = generation
  await engine.pause()
  if (gen !== generation) return
  cancelAnimationFrame(frameId)
  transport('paused')
  $('#status').textContent = English.messages.paused
}
$('#balance').onclick = () => {
  if (reaction) {
    q.value = reaction.equation
    changeFormula()
  }
}
const picker = $('#picker')
function openPicker() {
  if (!$('#pick-grid').childElementCount) {
    const grid = node('div', null, 'mini-table')
    for (const el of elements) {
      const b = button(el.symbol, () => {
        leaveContext()
        if (lawMode()) mode.value = 'chord'
        if (!picks) picks = Object.keys(counts)
        picks = picks.includes(el.symbol)
          ? picks.filter((s) => s !== el.symbol)
          : [...picks, el.symbol]
        q.value = picks.join('')
        if (['reaction', 'trend'].includes(mode.value)) mode.value = 'chord'
        refresh()
      })
      const [x, y] = position(el)
      b.style.gridArea = y + ' / ' + x
      b.style.setProperty('--fill', elementFill(el.symbol))
      b.style.setProperty('--symbol', symbolInk(el.symbol))
      b.title = el.name
      b.setAttribute('aria-label', el.symbol + ' · ' + el.name)
      grid.append(b)
    }
    $('#pick-grid').append(grid)
  }
  showPicks()
  picker.showModal()
}
$('#add').onclick = openPicker
picker.querySelector('.close').onclick = () => closeDialog(picker)
const feedback = $('#export-status')
$('#exports').onclick = async (e) => {
  const kind = e.target.closest('button')?.dataset.export
  if (!kind) return
  feedback.textContent = ''
  const formula = reaction?.equation || transportTitle()
  const model = refPanel.selectedModel()
  const name =
    scientist?.item.title || reaction?.title || bySymbol.get(formula)?.name || model?.name
  if (kind === 'share') {
    await shareScore(query(), formula, name, feedback, scientist?.person.name)
    return
  }
  const { instrument, volume } = formatOptions()
  const input = refPanel.exportInput() ?? {
    title: formula,
    separate: false,
    stepIndex: 0,
    three: false,
    labels: false,
    scientist: scientist?.person.name,
    soundtrack: { score, instrument, volume },
  }
  stop()
  try {
    const { openExport } = await import('./media-export')
    openExport(input, kind)
  } catch {
    feedback.textContent = 'Export could not open.'
  }
}
refresh(false)
edits = studioActions({
  snapshot: () => ({
    scientist,
    contextError,
    presetName,
    librarySelected,
    picks: picks?.slice() ?? null,
    controls: refPanel.snapshotControls(),
  }),
  restore(saved) {
    scientist = saved.scientist
    contextError = saved.contextError
    presetName = saved.presetName
    librarySelected = saved.librarySelected
    picks = saved.picks?.slice() ?? null
    if (scientist) showContext(scientist)
    else $('#scientist-context').hidden = true
    preview.stop()
    engine.setVolume(formatOptions().volume)
    refresh(false)
    refPanel.restoreControls(saved.controls)
    syncLocation()
  },
  transport: () => (state === 'playing' ? $('#pause').click() : start()),
  step(direction) {
    if (!lawMode() && refPanel.step(direction)) return
    if (lawMode()) {
      const laws = [...$('#law').options].filter((o) => !o.hidden)
      const at = laws.indexOf($('#law').selectedOptions[0])
      $('#law').value = laws[(at + direction + laws.length) % laws.length].value
      $('#law').dispatchEvent(new Event('input', { bubbles: true }))
      return
    }
    const all = [...document.querySelectorAll('#presets [data-formula]')]
    const at = all.findIndex((b) => b.dataset.formula === plainDigits(q.value))
    all[
      at < 0 ? (direction > 0 ? 0 : all.length - 1) : (at + direction + all.length) % all.length
    ].click()
  },
  fullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else if (!lawMode() && !refHost.querySelector('[data-expand]').hidden)
      refHost.querySelector('[data-expand]').click()
    else if (document.fullscreenEnabled)
      void $('#law-controls')
        .requestFullscreen()
        .catch(() => {})
    else $('#status').textContent = 'Fullscreen is unavailable in this browser.'
  },
})

if (scientist) {
  try {
    const intended = sessionStorage.getItem('scientist-play')
    sessionStorage.removeItem('scientist-play')
    if (intended === location.href) void start()
  } catch {
    /* Playback can still be started from the transport. */
  }
}
