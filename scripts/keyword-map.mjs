import { readFileSync, writeFileSync } from 'node:fs'
import elements from '../src/data/elements.json' with { type: 'json' }
import scientists from '../src/data/scientists.json' with { type: 'json' }
import { groups } from '../src/data/faq.ts'
import { listeningGuide } from '../src/lib/listening-guides.ts'

const core = [
  ['chemistry sonification', '/'],
  ['chemistry music', '/'],
  ['turn chemistry into sound', '/'],
  ['hear chemistry online', '/'],
  ['chemical formula to music', '/create/'],
  ['molecule music maker', '/create/'],
  ['special chemistry', '/discover/'],
  ['play a chemical formula', '/create/#studio-input'],
  ['chemical equation balancer', '/create/#studio-input'],
  ['formula to MIDI', '/create/'],
  ['save molecule sound as WAV', '/faq/#exports-1'],
  ['molecular sonification', '/molecules/'],
  ['molecule sounds', '/molecules/'],
  ['chemical reaction sounds', '/reactions/'],
  ['balanced chemical equations', '/reactions/'],
  ['interactive periodic table', '/library/#elements'],
  ['periodic table with sound', '/library/#elements'],
  ['periodic table trends', '/library/#elements'],
  ['electron configuration by element', '/elements/'],
  ['all 118 elements', '/elements/'],
  ['element sounds', '/elements/'],
  ['3D molecule viewer', '/create/#studio-visuals'],
  ['ball and stick model', '/create/#studio-visuals'],
  ['chemical structure viewer', '/create/#studio-visuals'],
  ['chemistry data sonification', '/how-it-works/#interpretation'],
  ['how to hear atoms', '/how-it-works/#parse-heading'],
  ['chemistry and music lesson', '/how-it-works/'],
  ['famous chemistry scientists', '/scientists/'],
  ['chemists and their discoveries', '/scientists/'],
  ['chemistry sonification FAQ', '/faq/'],
  ['periodic table data sources', '/about/#credits'],
]

const familiar =
  `water caffeine carbon-dioxide oxygen nitrogen d-glucose sucrose d-fructose beta-lactose methane
ammonia ozone hydrogen-peroxide acetic-acid citric-acid lactic-acid l-ascorbic-acid urea acetone glycerol
aspirin paracetamol ibuprofen dopamine serotonin melatonin adrenaline cortisol histamine cholesterol
atp adenine thymine glycine l-alanine l-tryptophan l-lysine l-glutamine biotin riboflavin
curcumin vanillin theobromine beta-carotene limonene sorbitol camphor indigo oleic-acid benzoic-acid
propane butane octane ethane ethene methanol acetylene carbon-monoxide nitrous-oxide sulfur-dioxide`.split(
    /\s+/,
  )
const names = {
  'l-ascorbic-acid': 'vitamin C',
  'beta-lactose': 'lactose',
  'beta-carotene': 'beta carotene',
  limonene: 'limonene',
  oxygen: 'oxygen molecule',
  nitrogen: 'nitrogen molecule',
}
const compounds = listeningGuide(false)
const molecules = familiar.map((id) => {
  const item = compounds.find((i) => i.id === id)
  if (!item) throw Error('Unknown compound ' + id)
  const name = names[id] ?? (id === 'atp' ? 'ATP' : item.name.replace(/^[LD]-/, '').toLowerCase())
  return [name + ' sound', '/molecules/#' + id, item.name + ' (' + item.formula + ')']
})
const reactions = listeningGuide(true).map(({ name, id }) => {
  const simple =
    {
      combustion: 'carbon combustion',
      neutralisation: 'acid base neutralization',
      'nitric-oxide-ozone': 'nitric oxide and ozone reaction',
      'peroxide-decomposition': 'hydrogen peroxide decomposition',
      'water-autoionisation': 'water autoionization',
      'acetic-acid-ionisation': 'acetic acid ionization',
    }[id] ?? name
  return [simple + ' equation', '/reactions/#' + id, name]
})

const questions = [
  ...groups.flatMap((g) =>
    g.items.map((q, i) => [
      {
        'What does oxygen sound like?': 'Do oxygen atoms and O2 sound the same?',
        'What does gold sound like?': 'Does gold sound different from carbon?',
      }[q.question] ?? q.question,
      '/faq/#' + g.id + '-' + (i + 1),
    ]),
  ),
  ['Can a molecule really make music?', '/how-it-works/#interpretation'],
  ['Why does water play two notes instead of three?', '/how-it-works/#parse-heading'],
  ['Which atom plays the higher note in water?', '/how-it-works/#interpretation'],
  ['Can two different molecules sound the same?', '/how-it-works/#interpretation'],
  ['Can you tell an element by its pitch?', '/how-it-works/#interpretation'],
  ['Why does oxygen sound brighter than hydrogen?', '/how-it-works/#interpretation'],
  ['Why does O2 play just one note?', '/how-it-works/#interpretation'],
  ['What does caffeine sound like?', '/molecules/#caffeine'],
  ['What does table sugar sound like?', '/molecules/#sucrose'],
  ['What does dopamine sound like?', '/molecules/#dopamine'],
  ['What does serotonin sound like?', '/molecules/#serotonin'],
  ['What does melatonin sound like?', '/molecules/#melatonin'],
  ['What does vitamin C sound like?', '/molecules/#l-ascorbic-acid'],
  ['What does a greenhouse gas sound like?', '/molecules/#carbon-dioxide'],
  ['What does photosynthesis sound like?', '/reactions/#photosynthesis'],
  ['Can you hear cellular respiration?', '/reactions/#aerobic-respiration'],
  ['What does fermentation sound like?', '/reactions/#fermentation'],
  ['Can you turn a balanced equation into music?', '/reactions/'],
  ['What note does hydrogen play?', '/elements/h/'],
  ['What note plays for element 118?', '/elements/og/'],
  ['What is the difference between a WAV file and a MIDI file?', '/how-it-works/#interpretation'],
  ['Can I rotate a molecule in my browser?', '/create/#studio-visuals'],
  ['How do you turn a formula into a video?', '/faq/#exports-2'],
  ['Can I play a formula without an account?', '/faq/#molecules-5'],
]
const sections = [
  ['Core', 31, core],
  [
    'Elements',
    118,
    elements.map((e) => {
      const name = e.name.toLowerCase()
      return [
        'What does ' + name + ' sound like?',
        '/elements/' + e.symbol.toLowerCase() + '/',
        name + ' sound · hear ' + name,
      ]
    }),
  ],
  ['Molecules', 60, molecules],
  ['Reactions', 30, reactions],
  [
    'Scientists',
    100,
    scientists.map((s) => [
      'What is ' + s.name + ' known for?',
      '/scientists/' + s.slug + '/',
      s.tagline,
    ]),
  ],
  ['Viral questions', 40, questions],
]
const unique = new Set()
let output = `# ChemistrySonify keyword map

379 primary queries plus 236 element variants give 615 distinct phrases. The 40 curiosity questions are editorial targets. No search volume, rankings or virality are claimed. Routes are relative to the deployment root. Each language uses the equivalent translated page with the same anchors.

Start with the plain-language query. Use the page title or a question heading for the topic, then answer it with the displayed score, cited record, lesson or control. The element variants share one page. Molecules and reactions link to specific examples in the two listening guides. Scientist questions use the reviewed name and biography.

`
for (const [label, count, rows] of sections) {
  if (rows.length !== count) throw Error(label + ' count ' + rows.length)
  const detail = {
    Elements: 'Related queries',
    Molecules: 'Example',
    Reactions: 'Example',
    Scientists: 'Profile topic',
  }[label]
  output +=
    '## ' +
    label +
    ' (' +
    count +
    ')\n\n| Query | Destination |' +
    (detail ? ' ' + detail + ' |' : '') +
    '\n| --- | --- |' +
    (detail ? ' --- |' : '') +
    '\n'
  for (const [query, url, context] of rows) {
    for (const phrase of [query, ...(label === 'Elements' ? context.split(' · ') : [])]) {
      const key = phrase.toLowerCase()
      if (unique.has(key)) throw Error('Duplicate keyword ' + key)
      unique.add(key)
    }
    output += '| ' + query + ' | `' + url + '` |' + (context ? ' ' + context + ' |' : '') + '\n'
  }
  output += '\n'
}
if (unique.size !== 615) throw Error('Unexpected query count')
const file = 'docs/KEYWORD_MAP.md'
if (process.argv.includes('--check')) {
  const normalized = (s) =>
    s
      .replace(/\s*\|\s*/g, '|')
      .replace(/-{3,}/g, '---')
      .trim()
  if (normalized(readFileSync(file, 'utf8').replaceAll('\r\n', '\n')) !== normalized(output))
    throw Error('Regenerate the keyword map')
} else writeFileSync(file, output.trimEnd() + '\n')
console.log('Keyword map:', unique.size, 'unique queries')
