import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { eraFor, fields, typeNames } from '../src/chem/scientist-types.ts'
import { parseFormula } from '../src/chem/formula-parser.ts'
import { balanceReaction } from '../src/chem/reaction-balancer.ts'
import { makeScore } from '../src/audio/score.ts'
import { validateCatalog } from '../src/lib/scientist-catalog.ts'
import elements from '../src/data/elements.json' with { type: 'json' }
const fieldWords = {
  Physical:
    'Physical|Founder|Atomic Theory|Quantum|Nuclear|Bonding|Surface|Spectra|Femtochemistry|Atmospheric|Electrochemistry',
  Organic: 'Organic|Supramolecular',
  Inorganic: 'Inorganic|Periodic Table|Radioactivity|Industrial',
  Biochemistry: 'Biochemistry|Crystallography',
  Analytical: 'Analytical',
  Materials: 'Materials',
}
const normalizeSlug = (text) =>
  text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
const heading = /^(\d+)\.\s+(.+?)\s+\((\d{4}[-–—][^)]*)\)\s+—\s+(.+)$/
export function parseManuscript(source) {
  const people = []
  let current,
    active = false
  for (const original of source.split(/\r?\n/)) {
    const line = original.trim()
    if (!line) continue
    if (/^Type counts\b/.test(line) && active) break
    const h = heading.exec(line)
    if (h) {
      active = true
      const number = Number(h[1])
      if (number !== people.length + 1)
        throw Error('Expected entry ' + (people.length + 1) + ', found ' + number)
      const [, , name, years, fieldsRaw] = h,
        birthYear = Number(years.slice(0, 4)),
        slug = normalizeSlug(name)
      const words = fieldsRaw.split(/\s*\/\s*/)
      current = {
        id: slug,
        slug,
        number,
        name,
        years,
        birthYear,
        fieldsRaw,
        fields: fields.filter((f) => words.some((w) => fieldWords[f].split('|').includes(w))),
        era: eraFor(birthYear),
        story: '',
        items: [],
      }
      people.push(current)
    } else if (active) {
      if (/^\[/.test(line)) {
        const m = /^\[(T[1-8]) ([^\]]+)\] (.+)$/.exec(line)
        if (!m)
          throw Error('Invalid item label or type code at entry ' + current.number + ': ' + line)
        current.items.push({ type: m[1], typeLabel: m[2], raw: line })
      } else {
        const prior = current.items.at(-1)
        if (!prior || !/^\s/.test(original) || /^\d+\./.test(line))
          throw Error('Unexpected manuscript line at entry ' + current.number + ': ' + line)
        prior.raw += '\n' + original.trimEnd()
      }
    }
  }
  if (people.length !== 100) throw Error('Expected 100 scientists, found ' + people.length)
  for (const p of people) {
    if (p.items.length < 3 || p.items.length > 4)
      throw Error('Entry ' + p.number + ' must have 3 or 4 items, found ' + p.items.length)
    const used = new Set()
    for (const i of p.items) {
      const body = i.raw.slice(i.raw.indexOf(']') + 2),
        split = body.indexOf(':')
      i.title = (split < 0 ? body : body.slice(0, split)).trim()
      i.equation = split < 0 ? null : body.slice(split + 1).trim() || null
      const base = normalizeSlug(i.title),
        suffix = used.has(base) ? '-' + (p.items.indexOf(i) + 1) : ''
      i.id = base + suffix
      used.add(i.id)
    }
  }
  return people
}
function resolveItem(i) {
  const missing = (reason) => ({ status: 'needs-data', statusReason: reason })
  if (i.raw.includes('[NEEDS DATA'))
    return missing('The manuscript marks this item as needing data.')
  let input, notes
  if (i.type === 'T8') {
    const property = /atomic weights?/i.test(i.title)
      ? 'weight'
      : /atomic number/i.test(i.title)
        ? 'number'
        : /electronegativity/i.test(i.title)
          ? 'electronegativity'
          : null
    if (/^(Law of Octaves|Periodic trend across a period)/.test(i.title))
      return {
        status: 'concept-only',
        statusReason: 'This qualitative pattern has no numerical property in the manuscript.',
      }
    if (!property || !/across the periodic table|play elements by/i.test(i.title))
      return missing(
        'Playback needs both a specific element series and a supported Periodic Table property.',
      )
    input = { mode: 'trend', series: 'all', property }
    notes = makeScore({}, { mode: 'trend', trend: 'all', property }, elements)
  } else if (i.type === 'T1' || i.type === 'T7') {
    // An unambiguous formula after a dash is still available for sound. Preserve the unsplit title.
    const formula =
      i.equation ?? (i.type === 'T7' ? / — ([A-Z][A-Za-z0-9()+-]*)$/.exec(i.title)?.[1] : undefined)
    if (!formula) return missing('The manuscript gives no explicit playable formula or equation.')
    if (/\b(?:ATP|ADP|Pi|UV|LixTiS2)\b|[ₓ]/u.test(formula))
      return missing(
        'The notation contains an abbreviation, radiation label or variable occupancy.',
      )
    if (/(?:^|\s)[A-Z][a-z]?\d+[+-](?:\s|$)/.test(formula) && !/^(?:N3-|CH3\+)$/.test(formula))
      return missing('The atom count and ionic charge need unambiguous notation.')
    try {
      if (i.type === 'T1') {
        const reaction = balanceReaction(formula, elements)
        if (!reaction.isBalanced)
          return missing('The supplied coefficients do not balance atoms and charge.')
        input = { mode: 'reaction', formula }
        notes = makeScore({}, input, elements, reaction)
      } else {
        const parsed = parseFormula(formula, elements)
        const mode =
          Object.keys(parsed.counts).length === 1 &&
          Object.values(parsed.counts)[0] === 1 &&
          !parsed.charge
            ? 'element'
            : 'chord'
        input = { mode, formula }
        notes = makeScore(parsed.counts, input, elements)
      }
    } catch (error) {
      return missing(error.message)
    }
  } else {
    return i.equation
      ? missing('This equation has no implemented curve or spectrum mapping.')
      : {
          status: 'concept-only',
          statusReason: 'The manuscript names a concept without a numerical equation.',
        }
  }
  if (!notes.length || !notes.every((n) => Number.isFinite(n.hz) && n.hz > 0))
    return missing('The input yields no finite score.')
  return { status: 'ready', statusReason: 'The studio computes a score from this input.', input }
}
export function buildCatalog(source, descriptions = []) {
  const scientists = parseManuscript(source),
    registry = new Map()
  for (const p of scientists)
    for (const i of p.items) {
      const { status, statusReason, input } = resolveItem(i)
      Object.assign(i, { status, statusReason, playableRef: null })
      if (input) {
        const key = JSON.stringify(input),
          id = 'input-' + createHash('sha256').update(key).digest('hex').slice(0, 20)
        registry.set(id, { id, ...input })
        i.playableRef = id
      }
    }
  // Editorial descriptions live beside the generated records and follow stable identifiers.
  // Rebuilding parser decisions must preserve them without copying old playback state.
  const bySlug = new Map(descriptions.map((person) => [person.slug, person]))
  for (const person of scientists) {
    const prior = bySlug.get(person.slug)
    for (const field of ['tagline', 'biography', 'fieldLabel'])
      if (prior?.[field]) person[field] = prior[field]
    const byItem = new Map(prior?.items.map((item) => [item.id, item.description]) ?? [])
    for (const item of person.items) {
      const description = byItem.get(item.id)
      if (description) item.description = description
    }
  }
  return validateCatalog(scientists, [...registry.values()])
}
export function counts({ scientists }) {
  const items = scientists.flatMap((p) => p.items)
  const frequencies = (keys, fn) => Object.fromEntries(keys.map((k) => [k, fn(k)]))
  return {
    scientists: scientists.length,
    items: items.length,
    types: frequencies(Object.keys(typeNames), (k) => items.filter((i) => i.type === k).length),
    statuses: frequencies(
      ['ready', 'concept-only', 'needs-data'],
      (k) => items.filter((i) => i.status === k).length,
    ),
    fields: frequencies(fields, (k) => scientists.filter((p) => p.fields.includes(k)).length),
  }
}
const reviewRules = [
  [
    /Boyle/,
    /Air \/ Oxygen/i,
    'Confirm the relationship between the mixture label and the supplied formula.',
  ],
  [
    /Thomson|Millikan|Chadwick/,
    /stand-in for the (electron|neutron)|(?:Electron|Neutron) \/ Hydrogen/i,
    'Playback uses the H formula. Confirm the stated use of a hydrogen atom as a stand-in.',
  ],
  [/Davy|Faraday/, /electrolysis/i, 'Confirm the attribution of the water electrolysis item.'],
  [/Berzelius/, /definite proportions/i, 'Confirm the attribution of the named law.'],
  [/Pierre Curie/, /piezoelectric/i, 'Confirm the attribution of the named effect.'],
  [
    /Franklin/,
    /DNA base pair/i,
    'Confirm the intended relationship to the X-ray diffraction work named in the title.',
  ],
  [/Krebs/, /overall/i, 'Confirm which process the word “overall” refers to in this equation.'],
  [
    /Pedersen/,
    /crown ether|ion complex/i,
    'Confirm the intended host and ion pairing across these items. Each Play link uses only its own printed formula.',
  ],
  [
    /Perkin/,
    /mauveine/i,
    'The manuscript identifies a mixture. Its representative component requires an owner decision.',
  ],
  [/.*/, /Vitamin B1 \(/, 'Confirm the printed charge and species label.'],
]
function review(catalog) {
  const result = counts(catalog),
    lines = [
      '# Scientist manuscript review',
      '',
      'Generated from the numbered entries in docs/scientists-source.md by npm run build:scientists. PDF line wraps are retained in raw rows.',
      '',
      '## Computed counts',
      '',
      result.scientists +
        ' scientists, ' +
        result.items +
        ' item occurrences, ' +
        catalog.playables.length +
        ' distinct playable inputs.',
      '',
    ]
  for (const values of [result.types, result.statuses, result.fields])
    lines.push(
      Object.entries(values)
        .map(([k, v]) => k + ' ' + v)
        .join(' · '),
      '',
    )
  lines.push('## Read-only items', '')
  const row = (p, text, reason) =>
    lines.push('Entry ' + p.number + ' · ' + p.name, '', '~~~text', text, '~~~', '', reason, '')
  for (const p of catalog.scientists)
    for (const i of p.items)
      if (i.status !== 'ready') row(p, i.raw, i.status + ' · ' + i.statusReason)
  lines.push('## Unmapped field words', '')
  const known = new Set(Object.values(fieldWords).flatMap((s) => s.split('|')))
  for (const p of catalog.scientists)
    for (const w of p.fieldsRaw.split(/\s*\/\s*/))
      if (!known.has(w)) row(p, p.fieldsRaw, 'Owner to decide the filter mapping for “' + w + '”.')
  lines.push('## Possible content issue, owner to decide', '')
  for (const p of catalog.scientists) {
    if (/[-–—]\s*$/.test(p.years))
      row(
        p,
        p.number + '. ' + p.name + ' (' + p.years + ') — ' + p.fieldsRaw,
        'Open-ended years. Living status is unverified.',
      )
    for (const i of p.items) {
      for (const [person, item, reason] of reviewRules) {
        if (person.test(p.name) && item.test(i.raw)) row(p, i.raw, reason)
      }
    }
  }
  lines.push(
    '## Physical constants',
    '',
    'The manuscript supplies no T2–T6 entries. Its reaction, formula and Periodic Table trend mappings introduce no physical constants.',
  )
  return lines.join('\n') + '\n'
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const catalog = buildCatalog(
    readFileSync('docs/scientists-source.md', 'utf8'),
    JSON.parse(readFileSync('src/data/scientists.json', 'utf8')),
  )
  for (const [file, data] of Object.entries(catalog))
    writeFileSync('src/data/' + file + '.json', JSON.stringify(data, null, 2) + '\n')
  writeFileSync('DATA_REVIEW.md', review(catalog))
  console.log(JSON.stringify(counts(catalog)))
}
