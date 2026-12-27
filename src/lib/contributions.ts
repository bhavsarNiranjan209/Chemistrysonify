export const treats = [
  { id: 'coffee', name: 'Coffee', price: 3, description: 'Fuel for late-night formulas.' },
  { id: 'breakfast', name: 'Breakfast', price: 8, description: 'Eggs, toast, a good start.' },
  { id: 'lunch', name: 'Lunch', price: 15, description: 'A warm bowl at midday.' },
] as const
export const suggested = treats[1]
export const presets = [5, 10, 50, 200, 500] as const
export const maximum = 1_000_000
export const capacity = 8
const usd = new Intl.NumberFormat('en-US', {
  currency: 'USD',
  style: 'currency',
  maximumFractionDigits: 0,
})
export const formatAmount = usd.format

export function contribution(value: string) {
  const digits = value.trim().replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 15))
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(digits)) return null
  const amount = Number(digits.replaceAll(',', ''))
  return amount >= 1 && amount <= maximum ? amount : null
}

export function benchPreview(amount: number, treat: (typeof treats)[number]) {
  const diamond = amount === maximum
  const count = diamond ? 1 : Math.floor(amount / treat.price)
  return {
    item: diamond ? 'diamond' : treat.id,
    count,
    shown: Math.min(capacity, Math.max(1, count)),
    label: diamond
      ? 'carbon'
      : amount < 10
        ? 'treat'
        : amount < 50
          ? 'meal'
          : amount < 500
            ? 'feast'
            : 'cafe',
  }
}
