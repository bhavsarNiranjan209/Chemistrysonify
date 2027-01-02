import { privacy } from './privacy'
import { terms } from './terms'

export { contact as inboxes } from '../../site.config.js'

interface Section {
  id: string
  title: string
  text: readonly string[]
  link?: 'credits' | 'email' | 'google'
}
export const policies: Record<'privacy' | 'terms', readonly Section[]> = { privacy, terms }
