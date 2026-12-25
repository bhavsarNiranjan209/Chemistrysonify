export const presets = [5, 10, 25, 50] as const
// Amounts are illustrative. Each threshold changes the drawing, never the terms.
export const previews = [
  { min: 0, formula: 'H2' },
  { min: presets[0], formula: 'H2O' },
  { min: presets[1], formula: 'NH3' },
  { min: presets[2], formula: 'CH4' },
  { min: presets[3], formula: 'C2H6' },
  { min: 100, formula: 'C6H6' },
] as const

export function contribution(value: string) {
  const decimal = value
    .trim()
    .replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 15))
    .replace(/[,٫]/g, '.')
  if (!/^(?:[0-9]+(?:\.\d{0,2})?|\.\d{1,2})$/.test(decimal)) return null
  const [whole, fraction = ''] = decimal.split('.')
  const minor = Number(whole + fraction.padEnd(2, '0'))
  if (!Number.isSafeInteger(minor) || minor < 1) return null
  return '$' + Math.floor(minor / 100) + '.' + String(minor % 100).padStart(2, '0')
}
