import { privacy } from './privacy'
import { terms } from './terms'

export const inboxes = {
  hello: 'hello@chemistrysonify.com',
  support: 'support@chemistrysonify.com',
  privacy: 'privacy@chemistrysonify.com',
  legal: 'legal@chemistrysonify.com',
} as const

interface Section {
  id: string
  title: string
  text: readonly string[]
  link?: 'credits' | 'email'
}
export const policies: Record<'privacy' | 'terms', readonly Section[]> = { privacy, terms }
