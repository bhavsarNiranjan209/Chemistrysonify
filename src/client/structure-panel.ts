import { cinemaControls } from './cinema-controls'
import heavyConfigurations from '../../scripts/viewer-sources/orbitals.json'
import { orbitalView } from './orbital-view'
import { reactionStepper } from './reaction-stepper'
import { reactionScheme } from './reaction-scheme'
import { reactionLayout } from '../viz/reaction-layout'
import type { Presentation } from '../viz/cinema'
import {
  candidates,
  atomic,
  standardForm,
  elementInfo,
  defaults,
  elementStats,
  structures,
  type Atom,
  type Pair,
  displayFormula,
  atomFacts,
  atomLabel,
  reactionParts,
  type Reaction,
  type Appearance,
  type Structure,
} from '../viz/reference-structures'
import { elementFill } from '../viz/palette'
import { recovery } from '../ui/recovery'
import { structureSVG } from '../viz/structure-svg'
import { repeatedCell } from '../viz/structure-annotations'
import type { referenceScene } from '../viz/reference-scene'
import { shareScore } from './share'
import type { ExportInput, Soundtrack } from '../viz/export-frame'
type Scene = NonNullable<ReturnType<typeof referenceScene>>

type Inputs = {
  title?: string
  scientist?: string
  readOnly?: boolean
  beforeExport?: () => void
  soundtrack?: () => Soundtrack
  rawFormula?: string
  formula?: string
  identity?: string
  records?: Structure[]
  note?: string
  choices?: string[]
  reaction?: Reaction | null
  view?: string
  error?: string
}
type Toggle = 'lone' | 'angle' | 'polar' | 'length' | 'rotate' | 'vibrate' | 'labels'
const toggleNames: Record<Toggle, string> = {
  lone: 'Lone pairs',
  angle: 'Bond angle',
  polar: 'Polarity',
  length: 'Bond length',
  rotate: 'Auto-rotate',
  vibrate: 'Vibration',
  labels: 'Labels',
}
function message(s: string) {
  const p = document.createElement('p')
  p.textContent = s
  return p
}

function geometryCaption(model?: Structure) {
  if (!model) return ''
  if (model.atoms.length === 1 && elementInfo.has(model.id)) return 'Neutral atom'
  if (model.edges?.length) return 'Unit cell'
  if (model.source.includes('idealised geometry')) return 'Idealised geometry'
  if (model.source.startsWith('https://pubchem.ncbi.nlm.nih.gov/compound/'))
    return 'PubChem structure'
  if (model.atoms.length === 1) return model.shape
  return 'Reference structure'
}

type OptionsHost = HTMLSelectElement | HTMLDivElement

function setChoices(
  host: OptionsHost,
  items: string[][],
  selected: string,
  name: string,
  disabled = false,
) {
  if (host instanceof HTMLSelectElement) {
    host.replaceChildren(...items.map(([value, label]) => new Option(label, value)))
    host.value = selected
    host.disabled = disabled
    return
  }
  const inputs = [...host.querySelectorAll('input')]
  if (
    inputs.length !== items.length ||
    inputs.some((input, i) => input.value !== items[i][0] || input.dataset.label !== items[i][1])
  ) {
    host.replaceChildren(
      ...items.map(([value, text]) => {
        const label = document.createElement('label')
        const radio = document.createElement('input')
        radio.type = 'radio'
        radio.name = name
        radio.value = value
        radio.dataset.label = text
        label.append(radio, text)
        return label
      }),
    )
  }
  for (const radio of host.querySelectorAll('input')) {
    radio.checked = radio.value === selected
    radio.disabled = disabled
  }
}
export function mountStructurePanel(
  panel: HTMLElement,
  params = new URLSearchParams(),
  scope = panel,
  previewAtom?: (atom: Atom, phase?: number) => HTMLElement,
) {
  const el = <T extends HTMLElement>(name: string) => scope.querySelector<T>('[data-' + name + ']')!
  const windowEl = el('stage'),
    stage = el('render'),
    dimension = panel.querySelector<HTMLSelectElement>('[data-dimension]'),
    choice = el<HTMLSelectElement>('choice'),
    pick = el<OptionsHost>('pick')
  for (const button of scope.querySelectorAll<HTMLButtonElement>('#presets button[data-formula]')) {
    button.textContent = displayFormula(button.dataset.formula!)
  }
  const opts: Appearance = { ...defaults }
  let orbit: Pair | undefined
  let initialChoice = params.get('structure')
  let initialLayout = params.get('layout')
  let orbital = false
  let orbitalUI: ReturnType<typeof orbitalView> | undefined
  const changed = () => panel.dispatchEvent(new Event('modelchange', { bubbles: true }))
  let inputs: Inputs = { view: '2d' },
    current: Structure | undefined,
    key = '',
    species = '',
    scene: Scene | undefined,
    revision = 0,
    fallbackNote = '',
    parts: ReturnType<typeof reactionParts> | undefined,
    stepIndex = 0,
    separate = false,
    overview = false,
    settled = false,
    automatic = false,
    transition = 0,
    frame = 0,
    comparison: ReturnType<typeof reactionScheme>,
    reaction: ReturnType<typeof reactionLayout>,
    pulseTimer = 0,
    pickedKey = ''
  const media = matchMedia('(prefers-reduced-motion: reduce)')
  if (dimension) opts.vibrate = !media.matches
  const morph = el('play-reaction')
  const togetherButton = el('together')
  const separateButton = el('separate')
  const nav = el('species-nav')
  const status = el('transition-status')
  const actions = el<HTMLElement>('media-export')
  function saveReaction(query: URLSearchParams) {
    if (!inputs.reaction || !parts || panel.hidden) return
    const records = inputs.reaction.records
    if (records) query.set('structure', records.map((record) => record.id).join(','))
    query.set('layout', separate ? 'separate' : 'together')
    if (separate) query.set('step', String(stepIndex))
  }
  function exportInput(): ExportInput | undefined {
    if (panel.hidden || (parts ? parts.flat().some((p) => !p.record) : !current)) return
    return {
      model: parts ? undefined : current,
      orbital: orbital ? orbitalUI?.frame() : undefined,
      reaction: inputs.reaction ?? undefined,
      layout: reaction,
      separate,
      stepIndex,
      title: inputs.title,
      scientist: inputs.scientist,
      readOnly: inputs.readOnly,
      element:
        !parts && elementInfo.has(inputs.choices?.length ? choice.value : species)
          ? inputs.choices?.length
            ? choice.value
            : species
          : undefined,
      soundtrack:
        inputs.soundtrack?.() ??
        (orbital ? { score: orbitalUI!.notes(), instrument: 'bell', volume: 0.55 } : undefined),
      three: inputs.view === '3d' && !fallbackNote,
      angle: parts ? undefined : (scene?.angle() ?? orbit),
      labels: opts.labels || !!cinema,
    }
  }
  if (actions)
    actions.onclick = async (event) => {
      const action = (event.target as Element).closest('button')?.dataset.export
      const input = exportInput()
      if (!input || !action) return
      const feedback = el('media-error')
      feedback.textContent = ''
      if (action === 'share') {
        const formula = input.reaction?.equation ?? input.element ?? input.model!.formula
        const query = new URLSearchParams()
        query.set(input.element ? 'el' : 'q', formula)
        if (input.model && !input.element) query.set('structure', input.model.id)
        if (input.reaction) saveReaction(query)
        if (input.three) query.set('view', '3d')
        if (input.orbital) query.set('model', 'orbital')
        await shareScore(
          query,
          formula,
          input.title || elementInfo.get(formula)?.name || input.model?.name,
          feedback,
          input.scientist,
        )
        return
      }
      if (action !== 'image' && action !== 'video' && action !== 'sound') return
      try {
        inputs.beforeExport?.()
        const { openExport } = await import('./media-export')
        if (!panel.hidden && !actions.hidden) openExport(input, action)
      } catch {
        feedback.textContent = 'Export could not open.'
      }
    }
  const activePart = () => {
    if (!parts || overview || !separate) return
    const [reactants, products] = parts
    return reactants[stepIndex] ?? products[stepIndex - reactants.length]
  }
  const syncStepper = reactionStepper(nav, windowEl, (index) => {
    stepIndex = index
    if (reaction && parts && index === parts.flat().length - 1 && !media.matches)
      playTransition(true)
    else select()
    changed()
  })
  let diagrams: ReturnType<typeof structureSVG>[] = []
  function present(state: Presentation) {
    const view =
      overview && !settled && reaction
        ? { ...state, transition, mapping: reaction.map, spread: 0 }
        : state
    if (comparison) comparison.present(view)
    else if (scene) scene.present(view)
    else for (const svg of diagrams) svg.present(view)
  }
  const cinema = panel.querySelector('[data-cinema]') ? cinemaControls(panel, present) : undefined
  function stopTransition() {
    cancelAnimationFrame(frame)
    frame = 0
    overview = settled = automatic = false
    transition = 0
    status.textContent = ''
    delete windowEl.dataset.transition
  }
  function setMode(alone: boolean) {
    stopTransition()
    separate = alone
    select()
    changed()
  }
  togetherButton.onclick = () => setMode(false)
  separateButton.onclick = () => setMode(true)
  function playTransition(auto: boolean) {
    if (!reaction) return
    stopTransition()
    automatic = auto
    overview = true
    settled = media.matches
    windowEl.dataset.transition = settled ? 'products' : 'moving'
    status.textContent = settled ? 'Products' : 'Illustrative atom rearrangement'
    if (nav.contains(document.activeElement)) windowEl.focus({ preventScroll: true })
    select()
  }
  function showFrame() {
    const draw = () => present(cinema?.state ?? { spread: 0, sites: Infinity, camera: false })
    draw()
    if (!overview || settled || frame) return
    const start = performance.now()
    function advance(now: number) {
      if (!overview || !reaction || panel.hidden) return
      transition = media.matches ? 1 : Math.min(1, (now - start) / 2050)
      draw()
      if (transition < 1) frame = requestAnimationFrame(advance)
      else {
        frame = 0
        settled = true
        status.textContent = 'Products'
        windowEl.dataset.transition = 'products'
        select()
        if (automatic) {
          // Hold the complete product side, then return to the named species.
          const end = now + 680
          const finish = (time: number) => {
            if (time < end) frame = requestAnimationFrame(finish)
            else setMode(true)
          }
          frame = requestAnimationFrame(finish)
        }
      }
    }
    frame = requestAnimationFrame(advance)
  }
  function showFacts(model: Structure, i: number, phase?: number) {
    const facts = el('facts')
    const [name, site, ...fields] = atomFacts(model, i).split(' · ')
    const title = document.createElement('strong')
    title.textContent = name + ' · ' + site
    facts.replaceChildren(title)
    if (previewAtom) facts.append(previewAtom(model.atoms[i], phase))
    for (const field of fields) {
      const row = document.createElement('span')
      const parts = field.match(
        /^(Formal charge|Partial charge|Electronegativity|Neighbours|Lone pairs|Atomic weight|site occupancy) (.+)$/,
      )
      if (parts) {
        const value = document.createElement('b')
        value.textContent = parts[2]
        row.append(parts[1] + ' ', value)
      } else row.textContent = field
      facts.append(row)
    }
  }
  function chosen(i: number) {
    if (overview && !settled) return
    opts.selected = i
    if (pick instanceof HTMLSelectElement) pick.value = String(i)
    else
      for (const radio of pick.querySelectorAll('input')) radio.checked = radio.value === String(i)
    if (current && i >= 0) {
      const owner = overview && reaction ? reaction.owners[i + reaction.map.length] : undefined
      if (owner) showFacts(owner.model, owner.index, owner.side)
      else showFacts(current, i, parts ? Number(stepIndex >= parts[0].length) : undefined)
    } else el('facts').replaceChildren()
    scene?.select(i)
    for (const g of stage.querySelectorAll<SVGElement>('[data-atom]')) {
      const selected = Number(g.dataset.atom) === i
      g.setAttribute('aria-pressed', String(selected))
    }
  }
  function abandon() {
    orbitalUI?.close()
    stopTransition()
    comparison?.dispose()
    comparison = undefined
    cinema?.cancel()
    diagrams = []
    revision++
    scene?.dispose()
    scene = undefined
    stage.replaceChildren()
  }
  function drawSVG() {
    if (orbital || !current || panel.hidden || scene || !stage.clientWidth || !stage.clientHeight)
      return
    const focused = (document.activeElement as SVGElement | null)?.dataset?.atom
    const svg = structureSVG(
      current,
      opts,
      overview && !settled ? undefined : chosen,
      stage.clientWidth,
      stage.clientHeight,
      orbit,
      Boolean(cinema),
    )
    diagrams = [svg]
    stage.replaceChildren(svg)
    showFrame()
    if (focused !== undefined)
      stage
        .querySelector<SVGElement>('[data-atom="' + focused + '"]')
        ?.focus({ preventScroll: true })
  }
  async function render() {
    const token = ++revision,
      three = inputs.view === '3d' && !fallbackNote
    const schemeView = Boolean(parts && !overview && !separate)
    comparison?.dispose()
    comparison = undefined
    const part = activePart()
    diagrams = []
    cinema?.configure(orbital ? undefined : current, three, schemeView)
    el('view-badge').textContent = three ? '3D model' : '2D structure'
    stage.classList.toggle('is-reaction', schemeView)
    windowEl.dataset.layout = parts
      ? overview
        ? 'animation'
        : separate
          ? 'separate'
          : 'together'
      : 'single'
    el('reaction-tools').hidden = !parts
    togetherButton.setAttribute('aria-pressed', String(!separate))
    separateButton.setAttribute('aria-pressed', String(separate))
    stage.classList.toggle('is-short', Boolean(current && current.atoms.length <= 3))
    windowEl.setAttribute(
      'aria-label',
      part
        ? (current?.name ?? part.formula) + ', species ' + (stepIndex + 1)
        : (inputs.reaction?.equation ?? current?.name ?? 'Structure'),
    )
    el('view-hint').textContent =
      three && current
        ? 'Drag or use arrows to rotate. Scroll or pinch to zoom. Right-drag or use two fingers to pan. Press 0 to reset.'
        : current || inputs.reaction
          ? 'Select an atom to inspect it.'
          : ''
    if (previewAtom && (current || inputs.reaction)) {
      el('view-hint').textContent =
        (three && current ? el('view-hint').textContent + ' ' : '') +
        'Select an atom to inspect it and hear its score note.'
    }
    if (part) {
      el('name').textContent =
        (current?.name ?? part.formula) + (part.example ? ' (example isomer)' : '')
      const hint = el('view-hint')
      hint.replaceChildren('Swipe or use ← → to change species.')
      if (current && three) hint.append(' Drag or use Shift + arrows to rotate.')
      if (current)
        hint.append(
          previewAtom
            ? ' Select an atom for its facts and score note.'
            : ' Select an atom to inspect it.',
        )
    } else {
      const formula = document.createElement('b')
      formula.textContent = displayFormula(inputs.reaction?.equation ?? current?.formula ?? species)
      el('name').replaceChildren(
        ...(current && !inputs.reaction ? [current.name + ' · '] : []),
        formula,
      )
    }
    if (current?.edges?.length) {
      el('view-hint').append(
        current.bonds.some((b) => b.kind === 'lattice')
          ? ' The frame marks the unit cell. Sticks show near-neighbour distances within it. Bond orders are unknown.'
          : ' The frame marks the repeating unit cell.',
      )
    }
    if (current && current.atoms.length > 15) {
      el('view-hint').append(' Crowded labels appear on selection.')
    }
    if (schemeView && three) el('view-hint').append(' Drag a molecule to rotate it.')
    if (parts && !reaction)
      el('view-hint').append(' No complete atom mapping is available for this equation.')
    if (overview)
      el('view-hint').textContent = settled
        ? 'Product molecules at the balanced endpoint. Select an atom to inspect it.'
        : 'Illustrative atom paths between balanced endpoints.'
    if (!cinema && three && current && opts.vibrate)
      el('view-hint').append(' Vibration pulses the entire model. It is an illustrative effect.')
    el('form-caption').textContent = overview
      ? settled
        ? 'Products'
        : 'Illustrative rearrangement'
      : schemeView
        ? 'Reaction scheme'
        : geometryCaption(current)
    for (const b of scope.querySelectorAll<HTMLButtonElement>('[data-toggle]')) {
      if (cinema && b.dataset.toggle === 'vibrate') continue
      const k = b.dataset.toggle as Toggle
      if (k === 'length')
        b.textContent = current?.bonds.some((b) => b.kind === 'lattice')
          ? 'Site distance'
          : toggleNames.length
      b.hidden = !three && (k === 'rotate' || k === 'vibrate')
      b.disabled =
        (k === 'angle' && !current?.angle && !schemeView) ||
        (k === 'length' && !current?.bonds.length && !schemeView) ||
        (k === 'polar' &&
          current?.dipole == null &&
          !current?.atoms.some((a) => a.partial !== null) &&
          !schemeView) ||
        (k === 'lone' && !current?.atoms.some((a) => a.pairs) && !schemeView) ||
        ((k === 'rotate' || k === 'vibrate') && media.matches) ||
        (overview && k === 'rotate')
      if (k === 'vibrate' && dimension) {
        b.hidden ||= orbital || (!current && !schemeView)
        b.querySelector('span')!.textContent = opts[k] ? 'On' : 'Off'
      }
      b.setAttribute('aria-pressed', String(opts[k]))
    }
    morph.hidden = !reaction
    morph.textContent = overview
      ? separate
        ? 'Back to species'
        : 'Back to equation'
      : media.matches
        ? 'Show products'
        : 'Reactants → products'
    el('pick-wrap').hidden = !current || (overview && !settled)
    const link = el<HTMLAnchorElement>('reference-link')
    link.hidden = !current?.source.startsWith('https://')
    if (!link.hidden) link.href = current!.source
    const radio = scope.querySelector<HTMLInputElement>('#visualizer input[value="2d"]')
    const offer2D =
      fallbackNote && (dimension || radio) && !panel.closest('[data-structure-disclosure]')
    const source = el('source-note')
    source.textContent = [
      offer2D ? '' : fallbackNote,
      inputs.note,
      current?.shape ?? '',
      current?.source.startsWith('https://')
        ? ''
        : current?.source.replace(' · idealised geometry', ''),
    ]
      .filter(Boolean)
      .join(' · ')
    if (offer2D) {
      const notice = recovery(
        'model',
        fallbackNote,
        'Switch to the 2D controls to explore the structure.',
        'Continue in 2D',
        () => {
          if (dimension) {
            dimension.value = '2d'
            dimension.dispatchEvent(new Event('change', { bubbles: true }))
          } else radio?.click()
          stage.focus()
        },
      )
      notice.setAttribute('role', 'status')
      source.prepend(notice)
    }
    const stats = el('stats')
    stats.replaceChildren()
    const element = inputs.choices?.length ? choice.value : species
    let values: [string, string][] = []
    if (inputs.reaction && !inputs.error) {
      const parts = reactionParts(inputs.reaction)
      values = [
        ['Reactant species', String(parts[0].length)],
        ['Product species', String(parts[1].length)],
      ]
    } else if (current && elementInfo.has(element)) {
      values = elementStats(element)
    } else if (current) {
      const lengths = current.bonds.map((b) => b.length)
      const lo = Math.min(...lengths),
        hi = Math.max(...lengths)
      values = [
        [
          'Bond length',
          lengths.length
            ? (lo === hi ? lo.toFixed(2) : lo.toFixed(2) + '–' + hi.toFixed(2)) + ' Å'
            : 'Not available',
        ],
        ['Bond angle', current.angle ? current.angle.degrees + '°' : 'Not available'],
        ['Dipole', current.dipole != null ? current.dipole + ' D' : 'Not available'],
      ]
    }
    for (const [name, value] of values) {
      const tile = document.createElement('span'),
        reading = document.createElement('strong')
      reading.textContent = value
      if (value === 'Not available') reading.dataset.missing = ''
      tile.append(name, reading)
      stats.append(tile)
    }
    if (current) {
      if (pickedKey !== current.id) {
        pickedKey = current.id
        const atoms = current.atoms.map((a, i) => [String(i), atomLabel(a, i)])
        if (pick instanceof HTMLSelectElement) atoms.unshift(['-1', 'Select an atom'])
        setChoices(pick, atoms, String(opts.selected), 'studio-atom')
        const species = new Set(current.atoms.map((a) => a.el))
        const sites = repeatedCell(current) ? current.atoms.length : 0
        el('legend').replaceChildren(
          ...Array.from(species, (symbol) => {
            const entry = document.createElement('span')
            entry.style.setProperty('--element-color', elementFill(symbol))
            const name = elementInfo.get(symbol)?.name ?? symbol
            entry.textContent = sites ? symbol + ' · ' + name + ' · ' + sites + ' sites' : name
            return entry
          }),
        )
      }
    } else {
      pickedKey = ''
      el('legend').replaceChildren()
    }
    if (orbital && current) {
      scene?.dispose()
      scene = undefined
      el('facts').replaceChildren()
      el('view-hint').textContent = ''
      orbitalUI ??= orbitalView(panel, () => inputs.soundtrack?.())
      orbitalUI.open(current.formula, three)
      return
    }
    orbitalUI?.close()
    if (!three || !current) {
      scene?.dispose()
      scene = undefined
    }
    const webglFallback = () => {
      fallbackNote = 'WebGL is unavailable. Showing the 2D structure.'
      select()
    }
    if (inputs.reaction && schemeView) {
      const equation = inputs.reaction
      try {
        const factory = three ? (await import('../viz/reference-scene')).referenceScene : undefined
        if (token !== revision || panel.hidden) return
        comparison = reactionScheme(stage, equation, opts, showFacts, factory, webglFallback)
        if (!comparison && three) {
          webglFallback()
          return
        }
        if (cinema) comparison?.present(cinema.state)
      } catch (error) {
        if (!three) throw error
        if (token === revision && !panel.hidden) webglFallback()
      }
      return
    }
    if (!current) {
      stage.replaceChildren(
        message(
          inputs.error ||
            (!el('choice-wrap').hidden && !choice.value
              ? 'Choose an isomer to view its structure.'
              : part
                ? 'No verified structure is available for this species.'
                : 'No verified structure is available for this selection.'),
        ),
      )
      return
    }
    if (!three) {
      drawSVG()
      return
    }
    if (!scene) {
      try {
        const { referenceScene } = await import('../viz/reference-scene')
        if (token !== revision || panel.hidden) return
        stage.replaceChildren()
        scene = referenceScene(stage, chosen, webglFallback)
      } catch {
        if (token !== revision || panel.hidden) return
        fallbackNote = 'The 3D viewer could not load. Showing the 2D structure.'
        select()
        return
      }
      if (!scene) {
        webglFallback()
        return
      }
    }
    scene.model(current, overview ? { ...opts, rotate: false } : opts)
    showFrame()
    if (orbit) scene.orient(...orbit)
  }
  function select() {
    const group = inputs.choices?.length ? inputs.choices : undefined,
      records =
        inputs.records ??
        (group || elementInfo.has(species) ? [] : candidates(species, inputs.identity)),
      alternatives = group ?? records.map((r) => r.id),
      multiple = alternatives.length > 1,
      prior = initialChoice ?? choice.value
    initialChoice = null
    choice.replaceChildren(
      ...(multiple && !group && !inputs.records ? [new Option('Choose an isomer', '')] : []),
      ...alternatives.map((v, i) => new Option(group ? v : records[i].name, v)),
    )
    if (alternatives.includes(prior)) choice.value = prior
    el('choice-wrap').hidden = !multiple
    const selectedSpecies = group ? choice.value : species
    const isElement = elementInfo.has(selectedSpecies) && !inputs.reaction && !inputs.error
    orbital =
      isElement &&
      Boolean(
        elementInfo.get(selectedSpecies)?.configuration ||
        Object.hasOwn(heavyConfigurations, selectedSpecies),
      )
    panel.toggleAttribute('data-orbitals', orbital)
    current = isElement
      ? orbital
        ? atomic(selectedSpecies)
        : standardForm(selectedSpecies)
      : multiple && !group
        ? records.find((r) => r.id === choice.value)
        : records[0]
    syncStepper(separate && !overview ? parts : undefined, stepIndex)
    if (inputs.reaction)
      current = overview ? (settled ? reaction?.products : reaction?.s) : activePart()?.record
    if (inputs.error) current = undefined
    if (actions) {
      actions.hidden = parts ? parts.flat().some((p) => !p.record) : !current
      for (const button of actions.querySelectorAll<HTMLButtonElement>(
        '[data-export="video"],[data-export="sound"]',
      ))
        button.hidden = !!inputs.readOnly
    }
    const next = parts
      ? inputs.reaction?.equation + ':' + stepIndex + ':' + current?.id
      : (current?.id ?? '')
    if (next !== key) {
      opts.selected = -1
      pickedKey = ''
      el('facts').textContent = ''
      key = next
    }
    void render()
  }
  function update(next: Inputs) {
    next = { ...next, view: dimension?.value ?? next.view ?? '2d' }
    // Only the display accepts a lower-case shorthand. The studio parser owns the score.
    const raw = next.rawFormula?.trim()
    if (next.error && raw && raw === raw.toLowerCase()) {
      const matches = new Set(
        structures.filter((r) => r.formula.toLowerCase() === raw).map((r) => r.formula),
      )
      const known = matches.size === 1 ? [...matches][0] : undefined
      if (known) next = { ...next, formula: known, error: undefined }
    }
    const old = inputs
    if (old.view !== next.view) fallbackNote = ''
    if (old.reaction?.equation !== next.reaction?.equation || panel.hidden || next.error) {
      stepIndex = 0
      separate = false
      stopTransition()
    } else if (old.view !== next.view) stopTransition()
    const equation = !next.error ? next.reaction : null
    parts = equation ? reactionParts(equation) : undefined
    if (parts && initialLayout === 'separate') {
      const step = Number(params.get('step'))
      separate = true
      stepIndex = Number.isInteger(step) && step >= 0 && step < parts.flat().length ? step : 0
    }
    initialLayout = null
    reaction = equation ? reactionLayout(equation) : undefined
    inputs = next
    panel.hidden = false
    const selectionChanged =
      old.formula !== next.formula || JSON.stringify(old.choices) !== JSON.stringify(next.choices)
    if (selectionChanged) choice.replaceChildren()
    species = next.formula ?? next.choices?.[0] ?? ''
    select()
  }
  if (dimension) dimension.onchange = () => update(inputs)
  for (const [k, name] of Object.entries(toggleNames)) {
    if (cinema && k === 'vibrate') continue
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = cinema && k === 'labels' ? 'Large labels' : name
    b.dataset.toggle = k
    b.onclick = () => {
      const key = k as Toggle
      opts[key] = !opts[key]
      void render()
      changed()
    }
    if (k === 'vibrate' && dimension) {
      const state = document.createElement('span')
      state.setAttribute('aria-hidden', 'true')
      b.append(state)
      panel.querySelector('figcaption')!.append(b)
    } else el('toggles').append(b)
  }
  pick.onchange = (event) =>
    chosen(Number((event.target as HTMLInputElement | HTMLSelectElement).value))
  choice.onchange = select
  el('reset-view').onclick = () => {
    if (overview) {
      setMode(separate)
      return
    }
    cinema?.reset()
    if (comparison) {
      comparison.reset()
      el('facts').replaceChildren()
      void render()
      return
    }
    chosen(-1)
    orbit = undefined
    scene?.reset()
    if (!scene) void render()
  }
  morph.onclick = () => (overview ? setMode(separate) : playTransition(false))
  let priorWidth = 0
  const resize = new ResizeObserver(() => {
    if (inputs.view !== '2d' && !fallbackNote) return
    if (parts && !separate && !overview) {
      if (priorWidth !== stage.clientWidth && !panel.hidden) void render()
    } else drawSVG()
    priorWidth = stage.clientWidth
  })
  resize.observe(stage)
  const onMotion = () => {
    if (media.matches) {
      opts.rotate = false
      opts.vibrate = false
    }
    void render()
  }
  media.addEventListener('change', onMotion)
  function pulse(i: number) {
    if (!current?.atoms[i] || panel.hidden) return
    scene?.pulse(i)
    stage.querySelectorAll('[data-pulse]').forEach((g) => g.removeAttribute('data-pulse'))
    const g = stage.querySelector('[data-atom="' + i + '"]')
    g?.setAttribute('data-pulse', '')
    clearTimeout(pulseTimer)
    pulseTimer = window.setTimeout(() => g?.removeAttribute('data-pulse'), 250)
  }
  function snapshotControls() {
    const v = orbitalUI?.frame()
    return {
      choice: choice.value,
      separate,
      stepIndex,
      options: { ...opts },
      speed: v?.speed,
      orbital: v ? v.selected.n + v.selected.type + '/' + (v.shape ? 'shape' : 'shells') : '',
    }
  }
  const api = {
    snapshotControls,
    restoreControls(saved: ReturnType<typeof snapshotControls>) {
      if (panel.hidden) return
      stopTransition()
      initialChoice = saved.choice
      separate = saved.separate && !!parts
      stepIndex = parts ? Math.min(saved.stepIndex, parts.flat().length - 1) : 0
      Object.assign(opts, saved.options, { selected: -1 })
      if (media.matches) opts.rotate = opts.vibrate = false
      fallbackNote = ''
      select()
      if (orbital && saved.orbital) orbitalUI?.restore(saved.orbital, saved.speed)
    },
    step(direction: number) {
      if (parts) {
        const length = parts.flat().length
        stepIndex = separate
          ? (stepIndex + direction + length) % length
          : direction > 0
            ? 0
            : length - 1
        setMode(true)
        return true
      }
      if (!el('choice-wrap').hidden && choice.options.length > 1) {
        const first = choice.options[0].value ? 0 : 1
        const length = choice.options.length - first
        choice.selectedIndex =
          first + ((choice.selectedIndex - first + direction + length) % length)
        choice.dispatchEvent(new Event('change', { bubbles: true }))
        return true
      }
      return false
    },
    update,
    saveReaction,
    exportInput,
    pulse,
    audio(...args: Parameters<NonNullable<typeof cinema>['audio']>) {
      if (orbital) orbitalUI?.audio(args[0], args[1], args[2])
      else cinema?.audio(...args)
    },
    isOrbital: () => !panel.hidden && orbital,
    setVolume: (volume: number) => orbitalUI?.setVolume(volume),
    orient(yaw: number, pitch: number) {
      orbit = [yaw, pitch]
      if (scene) scene.orient(yaw, pitch)
      else drawSVG()
    },
    selectedChoice() {
      if (panel.hidden || !choice.value || inputs.reaction) return
      if (
        !el('choice-wrap').hidden ||
        (inputs.identity && !elementInfo.has(species) && candidates(species).length > 1)
      )
        return choice.value
    },
    selectedModel: () => (panel.hidden || parts ? undefined : current),
    async snapshot() {
      if (panel.hidden) return
      if (orbital && orbitalUI)
        return {
          image: orbitalUI.canvas,
          label:
            el('name').textContent +
            ' · ' +
            (document.localize?.('Orbital view') ?? 'Orbital view'),
        }
      const part = activePart()
      const label =
        el('name').textContent +
        (part ? ' · ' + part.count + ' × ' + displayFormula(part.formula) : '')
      const image = scene
        ? scene.snapshot()
        : await (
            await import('../viz/structure-snapshot')
          ).captureStructureSVG(stage, comparison?.snapshot)
      return image ? { image, label } : undefined
    },
    symbol: (s: string) => current?.atoms.findIndex((a) => a.el === s) ?? -1,
    hide() {
      panel.hidden = true
      orbital = false
      fallbackNote = ''
      abandon()
    },
    dispose() {
      abandon()
      resize.disconnect()
      media.removeEventListener('change', onMotion)
      clearTimeout(pulseTimer)
    },
  }
  window.addEventListener(
    'pagehide',
    (e) => {
      if (!e.persisted) api.dispose()
    },
    { once: true },
  )
  return api
}
