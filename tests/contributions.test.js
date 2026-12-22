import test from 'node:test'
import assert from 'node:assert/strict'
import { contribution, providers } from '../src/lib/contributions.ts'

test('one-time support uses provider currencies and integer minor units', () => {
  for (const [provider, options] of Object.entries(providers)) {
    for (const amount of options.amounts)
      assert.equal(contribution(provider, String(amount)).amountMinor, 100 * amount)
    for (const bad of ['', ' ', '0', '0.00', '-5', '1e3', '1.333', 'Infinity', '10000000000000000'])
      assert.equal(contribution(provider, bad), null)
  }
  assert.deepEqual(contribution('razorpay', '100.09'), {
    provider: 'razorpay',
    currency: 'INR',
    amountMinor: 10009,
  })
  assert.deepEqual(contribution('paypal', '0,1'), {
    provider: 'paypal',
    currency: 'USD',
    amountMinor: 10,
  })
})
