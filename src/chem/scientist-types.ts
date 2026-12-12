export const fields = [
  'Physical',
  'Organic',
  'Inorganic',
  'Biochemistry',
  'Analytical',
  'Materials',
] as const
export type Field = (typeof fields)[number]
export const eras = [
  'Born before 1800',
  'Born 1800 to 1859',
  'Born 1860 to 1919',
  'Born 1920 or later',
] as const
export const typeNames = {
  T1: 'Reaction',
  T2: 'Law / Formula',
  T3: 'Kinetics and Energy',
  T4: 'Equilibrium and Acid–Base',
  T5: 'Electrochemistry',
  T6: 'Spectrum',
  T7: 'Molecule',
  T8: 'Trend',
} as const
export const typeIcons = { T1: '⇌', T2: 'ƒ', T3: 'Δ', T4: '⇄', T5: '±', T6: 'λ', T7: '⬡', T8: '↗' }
export function eraFor(year: number) {
  return year < 1800 ? eras[0] : year < 1860 ? eras[1] : year < 1920 ? eras[2] : eras[3]
}
export function displayYears(years: string) {
  return years.replace(/\s*[-–—]\s*/, '–')
}
