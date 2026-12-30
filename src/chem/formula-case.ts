const digits = '₀₁₂₃₄₅₆₇₈₉'
export const plainDigits = (text: string) =>
  text.replace(/[₀-₉]/g, (digit) => String(digits.indexOf(digit)))

// Keep charge magnitudes, hydrate multipliers and reaction coefficients on the baseline.
export function subscriptCounts(text: string) {
  return plainDigits(text).replace(/(?<=[A-Za-z)\]])\d+/g, (count) =>
    count.replace(/\d/g, (digit) => digits[Number(digit)]),
  )
}

// Preserve valid spelling first (CO and Co have different meanings). If a run
// needs repair, only accept a segmentation that accounts for every letter.
function symbols(word: string, known: ReadonlySet<string>) {
  const suffix: (string | undefined)[] = []
  suffix[word.length] = ''
  for (let i = word.length - 1; i >= 0; i--) {
    const first = word[i].toUpperCase()
    const second = word[i + 1]
    const pair = second && first + second.toLowerCase()
    const single = known.has(first) && suffix[i + 1] !== undefined
    const double = pair && known.has(pair) && suffix[i + 2] !== undefined
    if (double && (!single || second === second.toLowerCase())) suffix[i] = pair + suffix[i + 2]
    else if (single) suffix[i] = first + suffix[i + 1]
  }
  return suffix[0] ?? word
}

export function formulaCase(
  text: string,
  known: ReadonlySet<string>,
  compounds: Record<string, string>,
) {
  // A lowercase dictionary formula such as co2 has a familiar expansion. An
  // explicit Co2 still means two cobalt atoms.
  if (/^[a-z0-9]+$/.test(text) && /\d/.test(text)) {
    const match = Object.values(compounds).find((formula) => formula.toLowerCase() === text)
    if (match) return match
  }
  return text.replace(/[a-z]+/gi, (word) => symbols(word, known))
}
