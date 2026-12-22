export const providers = {
  razorpay: { region: 'India', name: 'Razorpay', currency: 'INR', amounts: [100, 250, 500, 1000] },
  paypal: { region: 'International', name: 'PayPal', currency: 'USD', amounts: [5, 10, 25, 50] },
} as const
export type Provider = keyof typeof providers

// Both providers use two decimal places for these currencies.
export function contribution(provider: Provider, value: string) {
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(value)) return null
  const [whole, fraction = ''] = value.split(/[.,]/)
  const minor = Number(whole + fraction.padEnd(2, '0'))
  if (!Number.isSafeInteger(minor) || minor < 1) return null
  return { provider, currency: providers[provider].currency, amountMinor: minor }
}
