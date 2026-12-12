import type { Counts } from '../chem/formula-parser.ts'
type ElementRecord = Pick<
  (typeof import('../data/elements.json'))[number],
  | 'number'
  | 'weight'
  | 'symbol'
  | 'period'
  | 'group'
  | 'electronegativity'
  | 'ionization'
  | 'radius'
  | 'shells'
>
type Reaction = { reactants: Counts; products: Counts }
type ScoreOptions = {
  mode?: string
  range?: string
  scale?: string
  root?: number
  duration?: number
  speed?: number
  trend?: string
  property?: string
}
export interface Note {
  phase?: number
  shell?: number
  symbol: string
  midi: number
  hz: number
  start: number
  duration: number
  gain: number
  cutoff: number
  reason: string
}
type Picked = { element: ElementRecord; count: number }
interface ScoreContext {
  options: ScoreOptions
  elements: ElementRecord[]
  reaction: Reaction | null
  notes: number[]
  picks: Picked[]
  length: number
  select: (counts: Counts) => Picked[]
  register: (el: ElementRecord) => ReturnType<typeof register>
  event: (
    el: ElementRecord,
    start: number,
    duration: number,
    gain: number,
    description: string,
    index?: number,
    includeRegister?: boolean,
  ) => Note
}
const scales: Record<string, number[]> = {
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pentatonic: [0, 2, 4, 7, 9],
}
const ranges: Record<string, [number, number]> = { full: [36, 96], low: [36, 72], high: [60, 96] }
const trendNames = {
  weight: 'atomic weight',
  number: 'atomic number',
  electronegativity: 'Pauling electronegativity',
  radius: 'atomic radius',
  ionization: 'first ionization energy',
}
const pitchNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
export const noteName = (midi: number) => pitchNames[midi % 12] + (Math.floor(midi / 12) - 1)
export const frequency = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

function bounded(value: unknown, lo: number, hi: number, fallback: number) {
  return value == null || !Number.isFinite(Number(value)) ? fallback : clamp(Number(value), lo, hi)
}

function makePalette(options: ScoreOptions) {
  const [low, high] = ranges[options.range ?? 'full'] ?? ranges.full
  const scale = scales[options.scale ?? 'pentatonic'] ?? scales.pentatonic
  const root = Math.round(bounded(options.root, 0, 11, 0))
  const notes = []
  for (let midi = low; midi <= high; midi++) {
    if (scale.includes((midi - root + 12) % 12)) notes.push(midi)
  }
  return notes
}

function register(element: ElementRecord, notes: number[]) {
  const fStart = element.number >= 89 ? 89 : 57
  const inSeries =
    (element.number >= 57 && element.number <= 71) ||
    (element.number >= 89 && element.number <= 103)
  const column = inSeries ? (element.number - fStart) / 14 : (Number(element.group) - 1) / 17
  const role = inSeries
    ? `series position ${element.number - fStart + 1} of 15`
    : `group ${element.group}`
  // Periods overlap in register, leaving room for horizontal motion within a row.
  const index = Math.round(((0.62 * (element.period - 1)) / 6 + 0.38 * column) * (notes.length - 1))
  return { index, basis: `period ${element.period}, ${role}` }
}

function brightness(element: ElementRecord) {
  return element.electronegativity !== null && Number.isFinite(element.electronegativity)
    ? 550 + 850 * clamp(element.electronegativity, 0, 4)
    : 2000
}

function chord(ctx: ScoreContext) {
  return ctx.picks.map(({ element, count }) =>
    ctx.event(
      element,
      0,
      ctx.length,
      Math.sqrt(count),
      `one chord voice for ${count} ${element.symbol} atom${count === 1 ? '' : 's'}`,
    ),
  )
}

function walk(ctx: ScoreContext) {
  const total = ctx.picks.reduce((n, p) => n + p.count, 0)
  // Sample the complete sequence for huge formulas without allocating an expanded atom array.
  const slots = Math.min(128, total)
  const step = ctx.length / slots
  let row = 0
  let end = ctx.picks[0]?.count ?? 0
  return Array.from({ length: slots }, (_, index) => {
    const ordinal = slots === 1 ? 0 : Math.round((index * (total - 1)) / (slots - 1))
    while (ordinal >= end) end += ctx.picks[++row].count
    return ctx.event(
      ctx.picks[row].element,
      index * step,
      step * 0.92,
      1,
      `atom ${ordinal + 1} of ${total}${total > slots ? ', sampled across 128 steps' : ''}`,
    )
  })
}

function elementMode(ctx: ScoreContext) {
  const slot = ctx.length / (3 * ctx.picks.length)
  return ctx.picks.flatMap(({ element }, index) => {
    const signature = 1 + ((element.number - 1) % 4)
    return [0, signature, 0].map((offset, beat) =>
      ctx.event(
        element,
        (3 * index + beat) * slot,
        0.92 * slot,
        beat === 0 ? 1 : 0.78,
        `atomic number ${element.number} gives a ${signature}-step motif; beat ${beat + 1}`,
        ctx.register(element).index + offset,
      ),
    )
  })
}

function shells(ctx: ScoreContext) {
  const rows = ctx.picks.filter(
    ({ element }) => Array.isArray(element.shells) && element.shells.some((n) => n > 0),
  )
  const slot = ctx.length / rows.length
  return rows.flatMap(({ element }, index) =>
    (element.shells ?? []).flatMap((population, shell) => {
      if (!(population > 0)) return []
      return {
        shell: shell + 1,
        ...ctx.event(
          element,
          index * slot,
          slot,
          Math.sqrt(population),
          `shell n=${shell + 1} holds ${population} electron${population === 1 ? '' : 's'}; higher shells add scale steps and electron count weights the voice`,
          ctx.register(element).index + shell - Math.floor((element.shells!.length - 1) / 2),
        ),
      }
    }),
  )
}

function trend(ctx: ScoreContext) {
  const match = /^(group|period)(\d{1,2})$/.exec(ctx.options.trend ?? 'period3')
  const property =
    ctx.options.property && Object.hasOwn(trendNames, ctx.options.property)
      ? (ctx.options.property as keyof typeof trendNames)
      : 'electronegativity'
  const all = ctx.options.trend === 'all'
  if (!match && !all) return []
  const available = ctx.elements
    .filter(
      (el) =>
        (all || (match && el[match[1] as 'period' | 'group'] === Number(match[2]))) &&
        Number.isFinite(el[property]),
    )
    .sort((a, b) => a.number - b.number)
  const values = available.map((el) => el[property]!)
  const low = Math.min(...values)
  const high = Math.max(...values)
  const slot = ctx.length / available.length
  return available.map((el, i) => {
    const normalized = high === low ? 0.5 : (el[property]! - low) / (high - low)
    const index = Math.round(normalized * (ctx.notes.length - 1))
    return ctx.event(
      el,
      i * slot,
      0.94 * slot,
      1,
      `${trendNames[property]} ${el[property]} in ${match ? match[1] + ' ' + match[2] : 'the periodic table'} (range ${low}–${high})`,
      index,
      false,
    )
  })
}

function reactionMode(ctx: ScoreContext) {
  if (!ctx.reaction) return []
  const phases = [
    ['reactants', 0],
    ['products', 1],
  ] as const
  return phases.flatMap(([side, phase]) =>
    ctx.select(ctx.reaction![side]).map(({ element, count }) => ({
      phase,
      ...ctx.event(
        element,
        (phase * ctx.length) / 2,
        ctx.length * 0.49,
        Math.sqrt(count),
        `${side} chord, ${count} atoms; ${phase ? 'resolution at the element pitch' : 'opening two scale steps above the element pitch'}`,
        ctx.register(element).index + (phase ? 0 : 2),
      ),
    })),
  )
}

const modes: Record<string, (ctx: ScoreContext) => Note[]> = {
  chord,
  walk,
  element: elementMode,
  shells,
  trend,
  reaction: reactionMode,
}
export const modeNames = Object.keys(modes)

export function makeScore(
  counts: Counts = {},
  options: ScoreOptions = {},
  elements: ElementRecord[] = [],
  reaction: Reaction | null = null,
) {
  const bySymbol = new Map(elements.map((el) => [el.symbol, el]))
  const select = (source: Counts) =>
    Object.entries(source ?? {}).flatMap(([symbol, count]) =>
      bySymbol.has(symbol) && Number.isSafeInteger(count) && count > 0
        ? [{ element: bySymbol.get(symbol)!, count }]
        : [],
    )
  const notes = makePalette(options)
  const ctx: ScoreContext = {
    options,
    elements,
    reaction,
    notes,
    select,
    picks: select(counts),
    length: bounded(options.duration, 0.25, 30, 4) / bounded(options.speed, 0.25, 4, 1),
    register: (el) => register(el, notes),
    event(element, start, duration, gain, description, index, includeRegister = true) {
      const base = register(element, notes)
      const midi = notes[clamp(index ?? base.index, 0, notes.length - 1)]
      const cutoff = brightness(element)
      const timbre = Number.isFinite(element.electronegativity)
        ? `EN ${element.electronegativity} → ${Math.round(cutoff)} Hz filter`
        : 'EN unavailable → neutral 2000 Hz filter'
      return {
        symbol: element.symbol,
        midi,
        hz: frequency(midi),
        start,
        duration,
        gain,
        cutoff,
        reason: `Artistic · ${includeRegister ? base.basis + '; ' : ''}${description}. ${timbre}.`,
      }
    },
  }
  const mode = options.mode && Object.hasOwn(modes, options.mode) ? modes[options.mode] : chord
  const score = mode(ctx)
  // Divide each simultaneous chord by its summed voice weights, retaining relative amplitudes.
  const weights = new Map<number, number>()
  for (const event of score) weights.set(event.start, (weights.get(event.start) ?? 0) + event.gain)
  for (const event of score)
    event.gain = (0.7 * event.gain) / Math.max(1, weights.get(event.start) ?? 0)
  return score
}
