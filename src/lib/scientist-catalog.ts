import { z } from 'astro/zod'
import { eras, fields, typeNames } from '../chem/scientist-types.ts'
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const text = z.string().min(1)
const status = z.enum(['ready', 'concept-only', 'needs-data'])
export const playableSchema = z.object({
  id,
  mode: z.enum(['chord', 'element', 'reaction', 'trend']),
  formula: text.optional(),
  series: text.optional(),
  property: z.enum(['electronegativity', 'weight', 'number']).optional(),
})
export const profileSchema = z.object({
  id,
  slug: id,
  number: z.int().min(1).max(100),
  name: text,
  years: text,
  birthYear: z.int(),
  fieldsRaw: text,
  fields: z.array(z.enum(fields)),
  era: z.enum(eras),
  story: z.literal(''),
  tagline: text.refine((value) => value.trim().split(/\s+/).length <= 8).optional(),
  biography: text.optional(),
  fieldLabel: text.optional(),
  items: z
    .array(
      z.object({
        id,
        type: z.enum(
          Object.keys(typeNames) as [keyof typeof typeNames, ...(keyof typeof typeNames)[]],
        ),
        typeLabel: text,
        title: text,
        description: text.optional(),
        equation: text.nullable(),
        raw: text,
        status,
        statusReason: text,
        playableRef: id.nullable(),
      }),
    )
    .min(3)
    .max(4),
})
export type Playable = z.infer<typeof playableSchema>
export function validateCatalog(profiles: unknown[], presets: unknown[]) {
  const scientists = z.array(profileSchema).length(100).parse(profiles),
    playables = z.array(playableSchema).parse(presets)
  const ids = new Set(playables.map((p) => p.id))
  if (ids.size !== playables.length || new Set(scientists.map((s) => s.slug)).size !== 100)
    throw Error('Duplicate scientist or playable ID')
  for (const [index, p] of scientists.entries()) {
    if (
      p.number !== index + 1 ||
      p.slug !== p.id ||
      new Set(p.items.map((i) => i.id)).size !== p.items.length
    )
      throw Error('Invalid numbering or item ID at ' + p.name)
    for (const i of p.items)
      if (i.status === 'ready' ? !i.playableRef || !ids.has(i.playableRef) : i.playableRef !== null)
        throw Error('Invalid playable link at ' + p.name + ' / ' + i.title)
  }
  return { scientists, playables }
}
