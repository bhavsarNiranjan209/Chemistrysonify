import type { CollectionEntry } from 'astro:content'
import { href } from '../lib/paths'
import { displayYears, typeIcons } from '../chem/scientist-types'
type Person = CollectionEntry<'scientists'>['data']
type Playable = CollectionEntry<'playables'>['data']
type PersonContext = Pick<Person, 'slug' | 'name' | 'years' | 'fieldsRaw'> & {
  items: Pick<
    Person['items'][number],
    'id' | 'type' | 'typeLabel' | 'title' | 'status' | 'playableRef'
  >[]
}
export async function readContext(params: URLSearchParams) {
  const slug = params.get('sci'),
    id = params.get('item')
  if (!slug && !id) return
  if (!slug || !id) throw Error('The scientist link is missing a scientist or item.')
  const response = await fetch(href('scientist-items.json'))
  if (!response.ok) throw Error('Could not load scientist items.')
  const { people, playables }: { people: PersonContext[]; playables: Record<string, Playable> } =
    await response.json()
  const person = people.find((p) => p.slug === slug),
    item = person?.items.find((i) => i.id === id)
  const playable = item?.playableRef ? playables[item.playableRef] : null
  if (!person || !item || item.status !== 'ready' || !playable)
    throw Error('This scientist item is unavailable for playback.')
  return { person, item: { ...item, playable } }
}
export function showContext(context: NonNullable<Awaited<ReturnType<typeof readContext>>>) {
  const host = document.querySelector<HTMLElement>('#scientist-context')!
  const { person, item } = context
  host.hidden = false
  host.querySelector('h2')!.textContent = person.name + ' · ' + displayYears(person.years)
  host.querySelector('p')!.replaceChildren(...person.fieldsRaw.split(/( \/ )/))
  host.querySelector('strong')!.textContent =
    typeIcons[item.type] + ' ' + item.type + ' ' + item.typeLabel + ' · ' + item.title
  const nav = host.querySelector('nav')!
  const profile = document.createElement('a')
  profile.href = href('scientists/' + person.slug + '/')
  profile.textContent = 'View scientist'
  nav.replaceChildren(profile)
  const index = person.items.findIndex((i) => i.id === item.id)
  for (const [offset, label] of [
    [-1, 'Previous item'],
    [1, 'Next item'],
  ] as const) {
    const neighbour = person.items[index + offset]
    if (!neighbour) continue
    const a = document.createElement('a')
    a.textContent = label + ' · ' + neighbour.title
    a.href =
      neighbour.status === 'ready'
        ? href('create/?' + new URLSearchParams({ sci: person.slug, item: neighbour.id }))
        : profile.href + '#item-' + person.slug + '-' + neighbour.id
    nav.append(a)
  }
}
