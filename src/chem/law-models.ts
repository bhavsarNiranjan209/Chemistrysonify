import { parseFormula } from './formula-parser.ts'
import { frequency, type Note } from '../audio/score.ts'
const gas = 'https://goldbook.iupac.org/terms/view/I02935'
const rates = 'https://openstax.org/books/chemistry-2e/pages/12-4-integrated-rate-laws'
export const constants = {
  R: 8.31446261815324,
  F: 6.02214076e23 * 1.602176634e-19,
  c: 299792458,
  h: 6.62607015e-34,
  rydberg: 10973731.568157,
  protonElectronRatio: 1836.152673426,
}
export const constantsSource = 'https://physics.nist.gov/cuu/Constants/'
type Definition = {
  title: string
  equation: string
  x: string
  y: string
  from: number
  to: number
  source: string
}
const quantum = 'https://physics.nist.gov/Pubs/AtSpec/node01.html'
export const laws = {
  boyle: {
    title: 'Boyle’s law',
    equation: 'P/P₀ = V₀/V at fixed temperature and amount',
    x: 'V/V₀',
    y: 'P/P₀',
    from: 0.25,
    to: 4,
    source: gas,
  },
  charles: {
    title: 'Charles’s law',
    equation: 'V/V₀ = T/T₀ at fixed pressure and amount (absolute temperatures)',
    x: 'T/T₀',
    y: 'V/V₀',
    from: 0.25,
    to: 4,
    source: gas,
  },
  'ideal-gas': {
    title: 'Ideal gas',
    equation: 'P = nRT/V · R = 8.31446261815324 J mol⁻¹ K⁻¹',
    x: 'Volume (L)',
    y: 'Pressure (kPa)',
    from: 5,
    to: 50,
    source: gas,
  },
  arrhenius: {
    title: 'Arrhenius rate',
    equation: 'k/A = exp[−1/(RT/Eₐ)]',
    x: 'RT/Eₐ',
    y: 'k/A',
    from: 0.1,
    to: 2,
    source: 'https://goldbook.iupac.org/terms/view/A00446',
  },
  decay: {
    title: 'First-order decay',
    equation: '[A]/[A]₀ = exp(−kt)',
    x: 'kt',
    y: 'Fraction remaining',
    from: 0,
    to: 5,
    source: rates,
  },
  maxwell: {
    title: 'Maxwell–Boltzmann speeds',
    equation: 'u = v/vₘₚ; density in u = 4u² exp(−u²)/√π',
    x: 'Reduced speed u',
    y: 'Probability density in u',
    from: 0,
    to: 3,
    source: 'https://openstax.org/books/chemistry-2e/pages/9-5-the-kinetic-molecular-theory',
  },
  buffer: {
    title: 'Henderson–Hasselbalch buffer',
    equation: 'pH − pKₐ = log₁₀(a(base)/a(acid))',
    x: 'Base/acid activity ratio',
    y: 'pH − pKₐ',
    from: 0.1,
    to: 10,
    source: 'https://goldbook.iupac.org/terms/view/H02781',
  },
  nernst: {
    title: 'Nernst potential',
    equation: 'E − E° = −RT ln(Q)/F for one electron · F = 96485.33212331002 C mol⁻¹',
    x: 'log₁₀ Q',
    y: 'E − E° (V)',
    from: -3,
    to: 3,
    source: 'https://goldbook.iupac.org/terms/view/09068',
  },
  balmer: {
    title: 'Hydrogen Balmer series',
    equation:
      'ν = cR∞(¼ − 1/n²)/(1 + mₑ/mₚ); n → 2 · c = 299792458 m/s · R∞ = 10973731.568157 m⁻¹ · mₚ/mₑ = 1836.152673426',
    x: 'Upper level n',
    y: 'Optical frequency (Hz)',
    from: 3,
    to: 8,
    source: quantum,
  },
  planck: {
    title: 'Planck photon energy',
    equation: 'E = hν · h = 6.62607015 × 10⁻³⁴ J s',
    x: 'Photon energy (10⁻¹⁹ J)',
    y: 'Optical frequency (Hz)',
    from: 2,
    to: 6,
    source: quantum,
  },
  titration: {
    title: 'Strong acid–base titration',
    equation:
      'Ideal monovalent pair at 25 °C. Equal analytical concentrations C = 0.01 mol/L (model input); D = C(1−x)/(1+x); [H⁺] − Kʷ/[H⁺] = D, Kʷ = 10⁻¹⁴.',
    x: 'Base equivalents x',
    y: 'pH',
    from: 0,
    to: 2,
    source: 'https://openstax.org/books/chemistry-2e/pages/14-key-equations',
  },
  equilibrium: {
    title: 'Equilibrium binding',
    equation:
      'For one independent site, θ = K a/(1 + K a). Increasing activity shifts binding equilibrium.',
    x: 'K × ligand activity',
    y: 'Occupied fraction',
    from: 0,
    to: 10,
    source: 'https://goldbook.iupac.org/terms/view/E02177',
  },
  battery: {
    title: 'Ideal intercalation voltage',
    equation:
      'E − E½ = (RT/F) ln[(1−x)/x] for independent sites and one electron; reference at half occupancy. F = 96485.33212331002 C/mol.',
    x: 'Occupied site fraction x',
    y: 'Relative open-circuit voltage (V)',
    from: 0.05,
    to: 0.95,
    source:
      'https://mitocw.ups.edu.ec/courses/chemical-engineering/10-626-electrochemical-energy-systems-spring-2014/lecture-notes/MIT10_626S14_S11lec10.pdf',
  },
  cell: {
    title: 'Standard cell and reaction quotient',
    equation:
      'Cu²⁺/Cu (+0.34 V) and Zn²⁺/Zn (−0.76 V): E = E°c − E°a − RT ln(Q)/(2F), at 298.15 K; F = 96485.33212331002 C/mol.',
    x: 'log₁₀ Q',
    y: 'Cell potential (V)',
    from: -3,
    to: 3,
    source: 'https://openstax.org/books/chemistry-2e/pages/17-3-electrode-and-cell-potentials',
  },
  moseley: {
    title: 'Moseley Kα approximation',
    equation:
      'ν ≈ ¾ c R∞ (Z − 1)²; Kα screening approximation, Z = 20–30. R∞ = 10973731.568157 m⁻¹; c = 299792458 m/s.',
    x: 'Atomic number Z',
    y: 'X-ray frequency (Hz)',
    from: 20,
    to: 30,
    source: 'https://www.fachschaft.physik.uni-freiburg.de/wp-content/uploads/2021/02/V83.pdf',
  },
  levels: {
    title: 'Hydrogen energy levels',
    equation:
      'Eₙ = −hcR∞/[(1 + mₑ/mₚ)n²]. Zero energy is the ionisation limit. h = 6.62607015 × 10⁻³⁴ J s.',
    x: 'Principal quantum number n',
    y: 'Bound state energy (J)',
    from: 1,
    to: 6,
    source: quantum,
  },
  dalton: {
    title: 'Dalton’s multiple proportions',
    equation: 'Mass O per mass N or C, divided by the first ratio within each series',
    x: 'Compound',
    y: 'Relative oxygen mass',
    from: 0,
    to: 4,
    source: 'https://pubs.rsc.org/en/content/articlehtml/2022/dt/d1dt04135e',
  },
} satisfies Record<string, Definition>
export type Law = keyof typeof laws
export function modelMode(law: Law) {
  return ['balmer', 'moseley', 'planck'].includes(law)
    ? 'spectrum'
    : law === 'levels'
      ? 'energy-diagram'
      : 'curve'
}
export function isLaw(value: unknown): value is Law {
  return typeof value === 'string' && Object.hasOwn(laws, value)
}
type Element = { name: string; symbol: string; weight: number | null }
type Sample = { x: number; y: number; label: string }
export function sampleLaw(
  law: Law,
  temperature: number,
  amount: number,
  elements: Element[],
): Sample[] {
  if (!Number.isFinite(temperature) || temperature <= 0 || !Number.isFinite(amount) || amount <= 0)
    throw Error('Choose positive temperature and amount.')
  if (law === 'dalton') {
    const oxygenPer = (formula: string, base: string) => {
      const counts = parseFormula(formula, elements).counts
      const mass = (s: string) => {
        const w = elements.find((e) => e.symbol === s)?.weight
        if (!w) throw Error('Missing standard atomic weight for ' + s)
        return counts[s] * w
      }
      return mass('O') / mass(base)
    }
    return ['CO', 'CO2', 'N2O', 'NO', 'NO2'].map((formula, i) => {
      const base = i < 2 ? 'C' : 'N'
      return {
        x: i,
        y: oxygenPer(formula, base) / oxygenPer(i < 2 ? 'CO' : 'N2O', base),
        label: formula,
      }
    })
  }
  const def = laws[law],
    count = law === 'moseley' ? 11 : ['balmer', 'levels'].includes(law) ? 6 : 25
  return Array.from({ length: count }, (_, i) => {
    const x = def.from + ((def.to - def.from) * i) / (count - 1)
    let y: number
    switch (law) {
      case 'levels':
        y =
          (-constants.h * constants.c * constants.rydberg) /
          ((1 + 1 / constants.protonElectronRatio) * x * x)
        break
      case 'moseley':
        y = 0.75 * constants.c * constants.rydberg * (x - 1) ** 2
        break
      case 'battery':
        y = ((constants.R * temperature) / constants.F) * Math.log((1 - x) / x)
        break
      case 'cell':
        y = 0.34 - -0.76 - (constants.R * 298.15 * Math.LN10 * x) / (2 * constants.F)
        break
      case 'equilibrium':
        y = x / (1 + x)
        break
      case 'titration': {
        const d = (0.01 * (1 - x)) / (1 + x),
          root = Math.hypot(d, 2e-7)
        y = -Math.log10(d >= 0 ? (d + root) / 2 : 2e-14 / (root - d))
        break
      }
      case 'boyle':
        y = 1 / x
        break
      case 'charles':
        y = x
        break
      case 'ideal-gas':
        y = (amount * constants.R * temperature) / x
        break
      case 'arrhenius':
        y = Math.exp(-1 / x)
        break
      case 'decay':
        y = Math.exp(-x)
        break
      case 'maxwell':
        y = (4 * x * x * Math.exp(-x * x)) / Math.sqrt(Math.PI)
        break
      case 'buffer':
        y = Math.log10(x)
        break
      case 'nernst':
        y = (-constants.R * temperature * Math.LN10 * x) / constants.F
        break
      case 'balmer':
        y =
          ((constants.c * constants.rydberg) / (1 + 1 / constants.protonElectronRatio)) *
          (0.25 - 1 / x ** 2)
        break
      case 'planck':
        y = (x * 1e-19) / constants.h
        break
    }
    return { x, y, label: law === 'balmer' ? 'n=' + x + ' → 2' : x.toPrecision(3) }
  })
}
export function lawScore(law: Law, rows: Sample[], seconds: number): Note[] {
  const ys = rows.map((p) => p.y),
    min = Math.min(...ys),
    max = Math.max(...ys)
  const step = seconds / rows.length
  const spectral = modelMode(law) === 'spectrum'
  const octaves = spectral ? Math.ceil(Math.log2(max / 880)) : 0
  return rows.map(({ label, y }, i) => {
    const hz = spectral
      ? y / 2 ** octaves
      : law === 'dalton'
        ? 220 * y
        : frequency(48 + Math.round((24 * (y - min)) / (max - min || 1)))
    return {
      symbol: label,
      midi: Math.round(69 + 12 * Math.log2(hz / 440)),
      hz,
      start: i * step,
      duration: step * 0.91,
      gain: 0.55,
      cutoff: 2400,
      reason:
        (spectral
          ? 'Physics-based · ' + octaves + ' octaves below the optical frequency.'
          : law === 'dalton'
            ? 'Artistic · oxygen mass ratio ' + y + '× gives ' + Math.log2(y) + ' octaves above A3.'
            : 'Artistic · relative curve height determines pitch.') +
        ' ' +
        laws[law].y +
        ' = ' +
        y.toPrecision(5),
    }
  })
}
