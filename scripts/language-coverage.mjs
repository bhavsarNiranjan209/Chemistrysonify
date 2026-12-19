import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'parse5'
import { attributes, fragments, ignored, keyOf, technical } from '../src/i18n/messages.js'
import { English } from '../src/i18n/en.js'
import { exportErrors, exportFailed, exportTemplates } from '../src/i18n/exports.ts'
import scientists from '../src/data/scientists.json' with { type: 'json' }
import elements from '../src/data/elements.json' with { type: 'json' }
import ts from 'typescript'
import { languages } from '../src/i18n/locales.js'
import { laws } from '../src/chem/law-models.ts'
import { makeScore } from '../src/audio/score.ts'

const groups = new Map()
const names = new Set([...scientists.map((s) => s.name), ...elements.map((e) => e.discoverer)])
const files = (root, pattern) =>
  readdirSync(root, { recursive: true })
    .filter((p) => pattern.test(p))
    .sort()
const add = (s, group) => {
  if (!s) return
  fragments(s).forEach((piece) => {
    const key = keyOf(piece)
    if (!key || technical(key) || names.has(key)) return
    if (!groups.has(key)) groups.set(key, new Set())
    groups.get(key).add(group)
  })
}
function collect(node, group) {
  if (node.nodeName === '#text') return add(node.value, group)
  const attrs = Object.fromEntries((node.attrs ?? []).map((a) => [a.name, a.value]))
  if (
    ignored.split(',').includes(node.tagName) ||
    attrs.translate === 'no' ||
    attrs.class?.split(' ').some((c) => ignored.split(',').includes('.' + c))
  )
    return
  attributes.forEach((k) => add(attrs[k], group))
  if (node.tagName === 'meta' && attrs.name === 'description') add(attrs.content, group)
  node.childNodes?.forEach((c) => collect(c, group))
  if (node.content) collect(node.content, group)
}
const pages = files('dist', /\.html$/)
pages.forEach((file) =>
  collect(parse(readFileSync(join('dist', file), 'utf8')), file.split(/[\\/]/)[0]),
)
Object.values(English)
  .flatMap((section) => Object.values(section))
  .forEach((s) => add(s, 'client'))
const exportMessages = [
  ...Object.values(exportTemplates),
  ...exportErrors,
  exportFailed,
  'Export & share',
  'Save the audio, notes or image, or share your settings.',
  'Download WAV',
  'Download MIDI',
  'Copy link',
  'Copy this link:',
  'Share',
  'Close export',
  'Format',
  'Image · PNG 2×',
  'Video + audio',
  'Orientation',
  'Portrait',
  'Landscape',
  'Square',
  'Quality',
  '8 Mbps',
  '14 Mbps',
  'Reaction',
  'Together',
  'Separate',
  'Vibration',
  'Cancel',
  'Download',
  'Retry',
  'Score',
  'Element score',
  'Number of notes',
  'Frequency spectrum',
  'Piano roll',
  'Artistic mapping',
  'Physics-based',
  'octave-transposed optical frequencies',
  'Structure unavailable',
  'Shared.',
  'Export could not open.',
  'Link copied.',
  'Link shared.',
  'Sharing cancelled.',
  'Preparing download…',
  'Download ready.',
  'Export structure',
  'Export image or video',
  'Export image',
  'Export settings',
  'Image or video',
  'Score PNG',
  'Create video',
  'Save PNG',
  'Save MP4',
  'Save WebM',
  'Video preview',
  'Video export',
  'Preparing preview…',
  'Rendering audio and video…',
  'Video ready. Preview with sound or save the file.',
  'Studio volume is muted. This video will be silent.',
  'Sharing failed. Copy the link instead.',
  'Sharing failed. Download the file instead.',
  'Download started.',
]
// The templates and errors include strings that start with numbers or have
// placeholders. All remaining export keys must be present in the UI inventory.
for (const source of [...Object.values(exportTemplates), ...exportErrors, exportFailed])
  add(source, 'export')
// Client-only data and templated messages that never occur in the initial HTML.
for (const file of [
  'viewer-structures',
  'special-structures',
  'conformers',
  'g2-geometries',
  'ccd-geometries',
]) {
  const models = JSON.parse(readFileSync('src/data/' + file + '.json', 'utf8'))
  for (const model of Object.values(models)) {
    add(model.name, 'viewer')
    add(model.shape, 'viewer')
  }
}
for (const law of Object.values(laws)) {
  for (const key of ['x', 'y', 'equation', 'title']) add(law[key], 'client')
}
for (const e of elements) {
  add(e.name, 'library')
  add([e.number, e.symbol, e.name, e.category].join(' '), 'client')
  add(e.description, 'client')
  add(makeScore({ [e.symbol]: 2 }, { mode: 'chord' }, [e])[0].reason, 'client')
}
for (const person of scientists)
  for (const field of person.fieldsRaw.split(' / ')) add(field, 'scientists')
add('8 of ' + elements.length + ' elements', 'library')
add('Water ball-and-stick model', 'viewer')
// Include messages that only appear after switching the reaction layout.
const reaction = [
  'Together',
  'Separate',
  'Reaction layout',
  'Reaction species',
  'Illustrative atom rearrangement',
  'Back to equation',
  'Show products',
  'Drag or use Shift + arrows to rotate.',
  'Select an atom for its facts and score note.',
  'The frame marks the repeating unit cell.',
  'Crowded labels appear on selection.',
  'Drag a molecule to rotate it.',
  'No complete atom mapping is available for this equation.',
  'Product molecules at the balanced endpoint. Select an atom to inspect it.',
  'Illustrative atom paths between balanced endpoints.',
  'No verified structure is available for this species.',
  'sites',
]
reaction.forEach((s) => add(s, 'reaction'))
const interactive = [
  'The structure could not load. Close and reopen to retry.',
  'The refined cell includes partially occupied sites. Inspect a site for its occupancy.',
  'site occupancy',
  'nucleus',
  'protons',
  'none',
  'produces',
  'f-block series',
  'filter',
  'example isomer',
  'unit cell',
  'diamond',
  'hexagonal graphite',
  'PubChem reference configuration',
  'Heavy-element configurations can be model-dependent.',
  'predicted',
  'calculated',
  '. These elements are skipped.',
  'Number of notes',
  'to',
  'and',
  'at',
  'in',
  'atom',
  'shell',
  'filter.',
  'This is a machine translation.',
  'Piano roll for',
  'notes over',
  'seconds.',
  'Water, 3D model. Drag to rotate, or use the arrow keys.',
  'Frequency spectrum from playback',
  'Change settings',
  'Filter by field',
  'Active filters',
  'Loading scientist…',
  'Drag to rotate',
  'Previous scientist',
  'Next scientist',
  'Close scientist',
  'View full profile',
  'Read only',
  'Playback audio',
  'Live spectrum',
  'Piano roll',
  'Score preview',
  'More options',
  'Switch theme',
  'Open menu',
  'Instruments',
  'Play sound',
  'Stop sound',
  'Play note',
  'Select an atom to inspect it and hear its score note.',
  'Drag or use arrows to rotate. Scroll or pinch to zoom. Right-drag or use two fingers to pan. Press 0 to reset. Select an atom to inspect it and hear its score note.',
  'No verified structure is available for this selection.',
  'No matches found',
  'Clear favorites',
  'No element selected',
  'Choose an isomer to view its structure.',
  'Not available for this element.',
  'No formula selected.',
  'Special Chemistry',
  'This language is unavailable offline.',
  'Switch to English',
  'Formula player',
  'species',
  'Supplied viewer reference',
  'On',
  'Off',
  'NEEDS DATA',
  'Step 1, 2 × H₂',
  'group',
  'Structure unavailable',
  'No matches found.',
  'Language',
  'Language settings',
  'Settings',
  'Close',
  'Select language',
  'Switch to light theme',
  'Switch to dark theme',
  'Translate this site',
  'Choose your language',
  'Language saved',
  'Choose a language',
  'Turn chemistry into sound',
  'Not available',
  'Change language',
  'Could not load this language. Try again.',
  'Use this language',
  'Choose language',
  'Reset',
  '# notes ready.',
  '# of # highlighted',
  'All # elements shown without highlighting',
  'Showing',
  'the molecule and spectrum.',
  'the spectrum.',
  'from basket',
  'Balanced equation:',
  'Suggested balance:',
  '. Playback uses these coefficients.',
  'PLANNED (not yet active)',
  'No results found',
  'Previous item',
  'No matches',
  'All categories',
  'Clear filters',
  'Stop playback',
  'Audio unavailable. Check browser audio permissions and try again.',
  'Clear search',
  'Load more',
  'Unavailable',
  'Hear',
  'Molecular cinema',
  'Motion is off in your device settings.',
  'Drag or use Shift + arrows to rotate. Select an atom to inspect it.',
  'Choose an element',
  'Tap again for details',
  'Download WAV',
  'Download MIDI',
  'Save PNG',
  'Copy link',
  'Switch to dark theme',
  'Play',
  'Stop',
  'Playing',
  'Source for',
  'Search',
  'English (US)',
  'English (UK)',
  'View',
  'Ready',
  'Country',
  'Type',
  'Language preferences',
  'Apply',
  'Use',
  'Done',
  'Cancel',
  'Back',
  'Loading…',
  'Save',
  'Select',
  'Close navigation',
  'Illustrative',
  'Number',
  'Step',
  'Not available',
  'Search elements',
  'Open settings',
  'Settings and language',
  'More',
  'Dark',
  'Light',
  'Appearance',
  'Theme',
  'Language and appearance',
  'Selected language',
  'Choose language',
  'Language selection',
  'Artistic sonification',
  'Drag to rotate',
  'Play in Studio',
  'All categories',
  'Next',
  'Previous',
  'Show more',
  'Favorites',
  'Tap to play',
  'Hear it',
  'Step',
  'Step 1',
  'Step 2',
  'Search scientists',
  'View all',
  'Featured',
  'period',
  'Your language is saved on this device.',
  'Use the arrows to change species.',
  'in Create',
  'Swipe or use',
  'to change species. Drag or use Shift + arrows to rotate. Select an atom to inspect it.',
  'molecular model',
  'geometry',
  'Reactants',
  'Products',
  'model',
  'structure',
  '3D MODEL',
  'NEEDS DATA',
  'Not for laboratory safety decisions.',
  'Enter a formula to hear its elements as a chord.',
  '2D',
  '3D',
  'Check the formula.',
  'Audio unavailable. Check your connection and browser audio settings.',
  'Filter by category',
  'Show all',
  'Settings',
  'No results',
  'Settings and language',
  'Filter',
  'All',
  'Sort',
  'View details',
  'Toggle navigation',
  'Play a formula',
  'Edit in Studio',
  'Formula',
  'Molecule',
  'Open',
  'Learn more',
  'Score',
  'Playing',
  'No verified 3D structure is available for this species.',
  'Current language',
  'Library',
  'Chemistry scientists',
  'Swipe or use ← → to change species.',
  'Swipe or use ← → to change species. Drag or use Shift + arrows to rotate. Select an atom to inspect it.',
  'On',
  'Off',
  'Play atom rearrangement',
  'WebGL unavailable. Showing the molecular illustration.',
  'Search by name or symbol',
  'Open navigation',
  'Close navigation',
  'Drag to rotate',
  'Loading audio…',
  'Playing',
  'Stop',
  'Play',
  'No matching elements. Try a different filter or search.',
  'Turn chemistry into sound.',
  'Reaction scheme',
  'Illustrative rearrangement',
  'Reactant',
  'Product',
  'Back to species',
  'Ball and stick',
  'Space-filling',
  'Sticks',
  'Atoms',
  'Lewis',
  'Bond lines',
  'Select an atom',
  '2D structure',
  '3D model',
  'Step',
  'Formula',
  'Name',
  'Title',
  'View details',
  'Open in Studio',
  'Add to basket',
  'Remove from basket',
  'Favourite',
  'Favourited',
  'Play in Studio',
  'Play in Create',
  'Start creating',
  'Browse the library',
  'All scientists',
  'Featured scientists',
  'Artistic',
  'Physics-based',
  'Not available',
  'English',
  'Playing',
  'Ready',
  'Loading',
  'Resume',
  'Pause',
  'live',
  'idle',
]
interactive.forEach((s) => add(s, 'client'))
function visit(n) {
  if (ts.isStringLiteralLike(n)) {
    const text = n.text.trim()
    if (
      /^[A-Z][a-zA-Z]/.test(text) &&
      !/[{}<>[\]#_]|https?:|^M\d|^[A-Za-z]+Event$/.test(text) &&
      (text.includes(' ') || !/[a-z][A-Z]/.test(text))
    )
      add(text, 'client')
  }
  ts.forEachChild(n, visit)
}
files('src', /^(client|ui|core|viz|audio|chem)[\\/].*\.[jt]s$/).forEach((f) => {
  if (f.endsWith('languages.ts')) return
  visit(ts.createSourceFile(f, readFileSync(join('src', f), 'utf8'), ts.ScriptTarget.Latest, true))
})
mkdirSync('.qa/languages', { recursive: true })
if (pages.length === 0) throw new Error('Build the site before checking language coverage')
const keys = Array.from(groups.keys()).sort()
for (const key of exportMessages) {
  const sections = groups.get(key)
  if (!sections) throw Error('Unused export message: ' + key)
  sections.add('export')
}
const index = Object.fromEntries(keys.map((k) => [k, [...groups.get(k)]]))
writeFileSync('.qa/languages/inventory.json', JSON.stringify(index, null, 2))
console.log({
  pages: pages.length,
  keys: keys.length,
  characters: keys.join('').length,
  words: keys.join(' ').split(' ').length,
})
if (process.argv.includes('--inventory')) process.exit(0)

const report = { pages: pages.length, messages: keys.length, sections: {}, locales: {} }
for (const set of groups.values())
  for (const section of set) report.sections[section] = (report.sections[section] ?? 0) + 1
const failures = []
const placeholders = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join(' ')
for (const code of Object.keys(languages)) {
  // US English is the source. Only regional spelling overrides need a UK download.
  const source = code === 'en-US'
  const regional = code === 'en-GB'
  const data = source ? {} : JSON.parse(readFileSync('public/locales/' + code + '.json', 'utf8'))
  let shared = 0
  for (const key of keys) {
    const value = Object.hasOwn(data, key) ? data[key] : source || regional ? key : undefined
    if (typeof value !== 'string' || !value.trim() || value.includes('�') || value.includes('??'))
      failures.push([code, 'missing or malformed', key])
    else if (value.split('#').length !== key.split('#').length)
      failures.push([code, 'count placeholders', key])
    else if (placeholders(value) !== placeholders(key))
      failures.push([code, 'named placeholders', key])
    else if (value === key) shared++
  }
  for (const k of Object.keys(data)) if (!groups.has(k)) failures.push([code, 'unused', k])
  if (!source && shared === keys.length) failures.push([code, 'no translations'])
  if (!regional && !source)
    for (const k of [
      ...exportMessages,
      'Element form',
      'Standard-state form',
      'Single neutral atom',
      'Highlight a category to explore the table',
      '# of # elements',
      'Loading ChemistrySonify',
      'No verified structure',
      'Site distance',
      'The frame marks the unit cell. Sticks show near-neighbour distances within it. Bond orders are unknown.',
      'ball-and-stick model',
      'Play',
      'Choose a language',
      'Privacy Policy',
      'Terms of Service',
      'Turn chemistry into sound.',
    ])
      if (typeof data[k] === 'string' && data[k].trim().toLowerCase() === k.toLowerCase())
        failures.push([code, 'untranslated', k])
  report.locales[code] = { keys: keys.length, bundled: Object.keys(data).length, identical: shared }
}
report.failures = failures
writeFileSync('.qa/languages/coverage.json', JSON.stringify(report, null, 2) + '\n')
console.table(report.locales)
console.log(report.sections)
if (failures.length) {
  console.error(failures.slice(0, 20))
  throw Error(failures.length + ' language errors. See .qa/languages/coverage.json')
}
console.log(
  'All locales covered. Identical text includes shared terminology and proper names. This does not verify translation quality.',
)
