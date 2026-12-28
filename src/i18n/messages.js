// English source strings are message IDs. Keep chemical notation and identifiers intact.
export const attributes = [
  'aria-label',
  'aria-description',
  'title',
  'alt',
  'placeholder',
  'aria-valuetext',
]
export const ignored =
  'script,style,code,pre,math,textarea,kbd,samp,[translate=no],.brand,.chemistry-background,.scientist-avatar,.special-formula,.formula-tag'
export const normalize = (text) => text.replace(/\s+/gu, ' ').trim()
// Keep variable data out of message IDs and preserve it verbatim on both sides of the lookup.
export function fragments(text) {
  const s = normalize(text)
  if (s.startsWith('Structure not available. ')) return s.split(/(^Structure not available\. )/)
  // Split only recognised templates. Each delimiter is retained, so recombining
  // the parts never changes an equation, a measurement or a user-entered value.
  if (
    /^(Pasted as |Copy this link: |Not available: |Net charge |Shell data not available for )/.test(
      s,
    )
  )
    return s.split(
      /(^Pasted as |^Copy this link: |^Not available: |^Net charge |^Shell data not available for |\. These elements are skipped\.$)/,
    )
  if (/^(Balanced equation: |Unbalanced equation: |Suggested balance: )/.test(s))
    return s.split(
      /(^Balanced equation: |^Unbalanced equation: |^Suggested balance: |\. Playback uses these coefficients\.$)/,
    )
  if (s.includes('·'))
    return s
      .split(/(\s*·\s*)/u)
      .flatMap((piece) => (piece.includes('·') ? [piece] : fragments(piece)))
  if (/^(Reactant|Product) (?:\d|[A-Z][a-z]?[₀-₉A-Z0-9])/.test(s))
    return s.split(/(^Reactant |^Product )/)
  if (/^Remove .+ filter$/.test(s)) return s.split(/(^Remove | filter$)/)
  if (/^Remove [A-Z][a-z]?$/.test(s)) return s.split(/(^Remove )/)
  if (/ ×$/.test(s)) return s.split(/( ×$)/)
  if (/^(?:atom|shell|Electron|site occupancy) \d/.test(s)) return s.split(/( [\d.%]+$)/)
  if (/ (?:nucleus|protons|sites|unit cell)$/.test(s) && !/ crystal unit cell$|^Probing /.test(s))
    return s.split(/( (?:nucleus|protons|sites|unit cell)$)/)
  if (/ \(example isomer\)$/.test(s)) return s.split(/( \(|\)$)/)
  if (/^Example isomer: /.test(s)) return s.split(/(^Example isomer: )/)
  if (/^.+ produces [A-G]♯?\d/.test(s)) return s.split(/( produces | [A-G]♯?\d\. |[A-G]♯?\d\. )/)
  if (/^.+ Hz\. Artistic$/.test(s)) return s.split(/(^.+ Hz\. )/)
  if (/^Atomic number \d+, /.test(s)) return s.split(/(, )/)
  if (/^Explore [A-Z]\w*\d\w* structure$/.test(s)) return s.split(/(^Explore | structure$)/)
  if (/^.+, species \d+$/.test(s)) return s.split(/(, | \d+$)/)
  if (/^[^\w]*T\d /.test(s)) return s.split(/(^[^\w]*T\d )/)
  if (/^.+ Choose a formula or mode to start a new score\.$/.test(s))
    return s.split(/( Choose a formula or mode to start a new score\.$)/)
  if (/^Eₙ = /.test(s)) return s.split(/(Zero energy is the ionisation limit\.)/)
  if (/^[\d.e+-]+ to [\d.e+-]+$/.test(s)) return s.split(/( to )/)
  if (
    /^(?:P\/P₀|V\/V₀|u = v|E − E° =|Ideal monovalent|For one independent|K × ligand|E − E½|Cu²⁺\/Cu|ν ≈)/.test(
      s,
    )
  )
    return s.split(
      /( at fixed temperature and amount| at fixed pressure and amount \(absolute temperatures\)|density in u|for one electron|Ideal monovalent pair at|Equal analytical concentrations|model input|For one independent site|Increasing activity shifts binding equilibrium\.|ligand activity|for independent sites and one electron|reference at half occupancy| and | at |screening approximation)/,
    )
  if (
    /^.+ structure$/.test(s) &&
    !/^(?:Chemical|Explore|View|Reference|2D|Element|Select|Molecular|View the|Open|No |Choose|Data |Probing |Light |Colour |Show )/.test(
      s,
    )
  )
    return s.split(/( structure$)/)
  if (/^.+ × \d+$/.test(s)) return s.split(/( × \d+$)/)
  if (/^.+ belongs to period /.test(s))
    return s.split(/( belongs to period | and has atomic number |\d+\.?)/)
  if (/^period \d+, /.test(s))
    return s.split(/(\d+(?:\.\d+)?|[,;.] | [A-Z][a-z]? | EN (?=\d)| → | Hz )/)
  if (/^(?:Liquid at standard|No measured bulk|Illustrative electron shells\.)/.test(s))
    return s
      .split(/(?<=\.) (?!$)/)
      .flatMap((part, i) => [
        i ? ' ' : '',
        ...part.split(/( [\d, ]+\.| \[Rn\][\dspdf ]+| \(|\)\.|^\.$)/),
      ])
  if (/^Enter both sides of a reaction, for example /.test(s))
    return s.split(/(^Enter both sides of a reaction, for example )/)
  if (/^H₂O or H₂/.test(s)) return s.split(/( or )/)
  if (/^Use H₂O$/.test(s)) return s.split(/(^Use )/)
  if (/^\d+ [A-Z][a-z]? [A-Z]/.test(s)) return s.split(/^(\d+ [A-Z][a-z]? )([A-Za-z]+ )/)
  if (/^Step \d+, \d+ × /.test(s)) return s.split(/( \d+, \d+ × )/)
  if (s.endsWith(' ball-and-stick model')) return s.split(/( ball-and-stick model$)/)
  if (/^Piano roll for \d+ notes over [0-9.]+ seconds\.$/.test(s))
    return s.split(/( \d+ | [0-9.]+ )/)
  if (/^Playing .+\. Showing the /.test(s)) return s.split(/(^Playing |\. |Showing )/)
  if (/^.+ Hz\. period /.test(s))
    return s
      .split(/(^.+ Hz\. )/)
      .flatMap((part) => (part.startsWith('period ') ? fragments(part) : part))
  if (/^Remove .+ from basket$/.test(s)) return s.split(/(^Remove | from basket$)/)
  if (/^.+ \(\d{4}–\d{0,4}\)$/.test(s)) return s.split(/( \(\d{4}–\d{0,4}\))$/)
  if (s.includes(' — [NEEDS DATA')) return s.split(/( — \[|NEEDS DATA)/)
  if (/^\d+, .+, \d{4}–/.test(s)) return s.split(/(, )/)
  if (/^Hear .+'s work as music/.test(s)) return s.split(/(^Hear |'s work as music, )/)
  if (/^Explore \w+ in the element library$/.test(s))
    return s.split(/(^Explore | in the element library$)/)
  if (/^[A-Za-z]+ \([A-Z][a-z]?\)/.test(s)) return s.split(/( \([A-Z][a-z]?\))/)
  if (
    /^(View .+ in [23]D|Source for |Explore the structure of |Play [A-Zαβ1(+]|Stop |Playing )/.test(
      s,
    ) &&
    !/^Play (?:in |Special Chemistry |a )/.test(s)
  )
    return s.split(
      /(^View | in [23]D$|^Source for | \(new tab\)$|^Explore the structure of |^Play |^Stop |^Playing )/,
    )
  return s.split(/(\s*\|\s*|\s*→\s*|\s*←\s*)/u)
}
export const technical = (text) =>
  !/[a-zA-Z]{2}/.test(text) ||
  /^(?:pH$|ν = cR∞|= 4u² |R = 8\.314|Eₙ = |h = 6\.626)/.test(text) ||
  /^(?:Hz\.?$|EN$|[A-Z]\w*\/\w*₀ =|[A-Z] − E|ν ≈ |u = v|θ =|\[A\]\/|log₁₀ |[+−(]\d|,? ?(?:E|D|Z|K|F|R∞) = |P = nRT|k\/A = |pH −|[Δ;] |C = 0\.01|[A-Z] × |, θ =|\. F = |¼ |Z = |[A-Z] mass\/|25 °C\.|298\.15 K|Cu²⁺\/Cu|Zn²⁺\/Zn)/.test(
    text,
  ) ||
  /^(?:[A-Z][a-z]?, ){2,}[A-Z][a-z]?$/.test(text) ||
  (/^(?:[A-Z][a-z]?|[₀-₉0-9⁰-⁹⁺⁻()[\].,;+=⇌→\s-])+$/u.test(text) &&
    !/^(3D |NEEDS DATA|FAQ$|On$)/.test(text)) ||
  /^(?:RT\/Eₐ|ATP|bcc|fcc|hcp|sc|kt|PDB \d.*|MP2\/6-31G\*\*)$/.test(text) ||
  /^[0-9.]+ (?:Hz|K|pm|kJ\/mol|g\/cm³|eV)$/.test(text) ||
  /^(?:https?:\/\/|www\.|[\w.+-]+@|cs-|#[\w-]+$)/i.test(text) ||
  /^(?:\d+[spdf]\d+|\[[A-Z][a-z]?\]|\s)+$/.test(text) ||
  /^(?:ChemistrySonify|Sonify|Inter|IBM Plex Mono|PubChem|IUPAC|NIST|RSC|WebGL|Web Audio API|MIDI|PNG|WAV|Hz|kHz|BPM|2D|3D|ASE|CIAAW|PubChem3D|wwPDB|HTML|JSON|CSV)$/i.test(
    text,
  )
export const counts =
  /\b\d+(?= (?:of |items?$|playable|entries|categories|scientists?|results?|elements?|notes?|matches|species|atoms?|highlighted))/g
export const keyOf = (text) =>
  searchMessage(normalize(text))?.key ??
  normalize(text)
    .replace(/^\d+\. +/, '')
    .replace(/^(Atomic number|Period|Group|group) \d+$/, '$1')
    .replace(counts, '#')

function searchMessage(text) {
  const question = /^What does ([a-z]+) \(([A-Z][a-z]?)\) sound like\?$/.exec(text)
  if (question)
    return {
      key: 'What does {element} sound like?',
      fields: { element: question[1], symbol: question[2] },
    }
  const note = /^In Chord mode, ([a-z]+) \(([A-Z][a-z]?)\) plays (.+) \(([\d.]+) Hz\)\.$/.exec(text)
  if (note)
    return {
      key: 'In Chord mode, {element} plays {note} ({hz} Hz).',
      fields: { element: note[1], symbol: note[2], note: note[3], hz: note[4] },
    }
  const profile = /^What is (.+) known for\?$/.exec(text)
  if (profile) return { key: 'What is {person} known for?', fields: { person: profile[1] } }
}

export function localizeMessage(text, messages) {
  const content = fragments(text)
    .map((part) => {
      const source = normalize(part)
      const key = keyOf(source)
      if (!key || technical(key) || !Object.hasOwn(messages, key)) return part
      const fields = searchMessage(source)?.fields
      if (fields) {
        if (fields.element) {
          const name = fields.element[0].toUpperCase() + fields.element.slice(1)
          fields.element = (messages[name] ?? fields.element) + ' (' + fields.symbol + ')'
        }
        return part.replace(source, () =>
          messages[key].replace(/\{(\w+)\}/g, (_, field) => fields[field]),
        )
      }
      const numbers = source.match(counts) ?? []
      let offset = 0
      const translated = messages[key].replace(/#/g, () => numbers[offset++] ?? '#')
      const prefix = source.match(/^\d+\. +/)?.[0] ?? ''
      const suffix = source.match(/^(?:Atomic number|Period|Group|group)( \d+)$/)?.[1] ?? ''
      return part.replace(source, () => prefix + translated + suffix)
    })
    .join('')
  return content === normalize(text) ? text : text.replace(text.trim(), () => content)
}
